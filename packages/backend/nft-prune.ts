import { nodeFileTrace } from '@vercel/nft'
import {
  cp,
  glob,
  lstat,
  mkdir,
  readFile,
  readlink,
  realpath,
  rm,
  symlink,
} from 'node:fs/promises'
import { dirname, join, relative, resolve as pathResolve } from 'node:path'

import {
  type PackageJson,
  resolveExportSubpath,
  resolveHashSpecifier,
  workspaceSubpath,
} from './nft-imports.ts'

interface ManualPackageEntry {
  package: string
  siblingGlob: string
  reason: string
}

const [, , baseArg, packageDirArg, outDirArg, manualPackagesConfigArg] =
  process.argv
if (!baseArg || !packageDirArg || !outDirArg) {
  console.error(
    'Usage: node nft-prune.ts <base> <packageDir> <outDir> [manualPackagesConfig]',
  )
  process.exit(1)
}
const base: string = baseArg
const packageDir: string = packageDirArg
const outDir: string = outDirArg
const manualPackagesConfig: string =
  manualPackagesConfigArg ?? join(packageDir, 'nft-manual-packages.json')

async function loadManualPackages(path: string): Promise<ManualPackageEntry[]> {
  try {
    const mod = (await import(path, { with: { type: 'json' } })) as {
      default: ManualPackageEntry[]
    }
    return mod.default
  } catch {
    return []
  }
}

const UNTRACED_IMPORT_RE = /from\s+["']((?:#|@rblocks\/)[^"']+)["']/gu

const pkgJsonCache = new Map<string, PackageJson>()
async function loadPkgJson(pkgRoot: string): Promise<PackageJson> {
  const cached = pkgJsonCache.get(pkgRoot)
  if (cached) return cached
  const pkg = JSON.parse(
    await readFile(join(pkgRoot, 'package.json'), 'utf8'),
  ) as PackageJson
  pkgJsonCache.set(pkgRoot, pkg)
  return pkg
}

const PACKAGE_PREFIX_RE = /^packages\/([^/]+)\//u
function ownerPackageRoot(relPath: string): string | null {
  const name = PACKAGE_PREFIX_RE.exec(relPath)?.[1]
  return name ? `${base}/packages/${name}` : null
}

async function workspaceImportTarget(pkgRoot: string, specifier: string) {
  const dependency = workspaceSubpath(specifier)
  if (!dependency) return null
  const depRoot = await realpath(
    join(pkgRoot, 'node_modules', dependency.name),
  ).catch(() => null)
  if (!depRoot) return null
  const target = resolveExportSubpath(
    await loadPkgJson(depRoot),
    dependency.subpath,
  )
  return target && join(depRoot, target)
}

function importTarget(pkgRoot: string, pkg: PackageJson, specifier: string) {
  if (!specifier.startsWith('#')) {
    return workspaceImportTarget(pkgRoot, specifier)
  }
  const target = resolveHashSpecifier(pkg, specifier)
  return Promise.resolve(target && join(pkgRoot, target))
}

async function findUntracedImportTargets(relPath: string): Promise<string[]> {
  const pkgRoot = ownerPackageRoot(relPath)
  if (!pkgRoot) return []
  const absPath = join(base, relPath)
  const st = await lstat(absPath)
  if (!st.isFile() || !relPath.endsWith('.js')) return []

  const [content, pkg] = await Promise.all([
    readFile(absPath, 'utf8'),
    loadPkgJson(pkgRoot),
  ])
  const targets = await Promise.all(
    content
      .matchAll(UNTRACED_IMPORT_RE)
      .map((m) => importTarget(pkgRoot, pkg, m[1] ?? '')),
  )
  return targets.filter((target) => target != null)
}

async function traceRound(
  toTrace: Set<string>,
  knownEntries: Set<string>,
  allFiles: Set<string>,
): Promise<Set<string>> {
  if (toTrace.size === 0) return allFiles

  const { fileList } = await nodeFileTrace([...toTrace], { base })
  const traced = allFiles.union(fileList)
  const candidates = await Promise.all(
    fileList.values().map((relPath) => findUntracedImportTargets(relPath)),
  )
  const newEntries = new Set(
    candidates.flat().filter((target) => !traced.has(relative(base, target))),
  ).difference(knownEntries)
  return traceRound(newEntries, knownEntries.union(newEntries), traced)
}

function traceUntilStable(seedEntries: Set<string>): Promise<Set<string>> {
  return traceRound(seedEntries, seedEntries, new Set())
}

const entries = new Set(
  await Array.fromAsync(
    glob('dist/**/*.js', { cwd: packageDir }),
    (f) => `${packageDir}/${f}`,
  ),
)

const fileList = await traceUntilStable(entries)

console.log(`nft-prune: traced ${fileList.size} files`)

await rm(outDir, { recursive: true, force: true })

async function copyTracedFile(relPath: string): Promise<void> {
  const src = join(base, relPath)
  const dest = join(outDir, relPath)
  await mkdir(dirname(dest), { recursive: true })
  const st = await lstat(src)
  if (st.isSymbolicLink()) {
    const target = await readlink(src)
    await symlink(target, dest).catch(() => {})
  } else {
    await cp(src, dest)
    if (PACKAGE_PREFIX_RE.test(relPath) && relPath.endsWith('.js')) {
      await cp(`${src}.map`, `${dest}.map`).catch(() => {})
    }
  }
}

await Promise.all(fileList.values().map((file) => copyTracedFile(file)))

async function unionPackage(pkgAbsPath: string): Promise<void> {
  const st = await lstat(pkgAbsPath).catch(() => null)
  if (!st) return
  const relPath = relative(base, pkgAbsPath)
  if (st.isSymbolicLink()) {
    const target = await readlink(pkgAbsPath)
    const destSymlink = join(outDir, relPath)
    await mkdir(dirname(destSymlink), { recursive: true })
    await symlink(target, destSymlink).catch(() => {})
    const realTargetAbs = pathResolve(dirname(pkgAbsPath), target)
    const destReal = join(outDir, relative(base, realTargetAbs))
    await mkdir(dirname(destReal), { recursive: true })
    await cp(realTargetAbs, destReal, { recursive: true })
  } else {
    const dest = join(outDir, relPath)
    await mkdir(dirname(dest), { recursive: true })
    await cp(pkgAbsPath, dest, { recursive: true })
  }
}

const manualPackages = await loadManualPackages(manualPackagesConfig)

await Promise.all(
  manualPackages.map(async ({ package: pkgName, siblingGlob }) => {
    const pkgReal = await realpath(join(packageDir, 'node_modules', pkgName))
    const siblingsDir = dirname(pkgReal)
    const selfName = pkgName.split('/').at(-1)
    const siblings = (
      await Array.fromAsync(glob(siblingGlob, { cwd: siblingsDir }))
    ).filter((entry) => entry !== selfName)
    await Promise.all(
      siblings.map((entry) => unionPackage(join(siblingsDir, entry))),
    )
  }),
)

console.log(`nft-prune: wrote pruned tree to ${outDir}`)
