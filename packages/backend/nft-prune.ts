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

// @vercel/nft only resolves package.json "imports"/"exports" via a fixed
// condition list; This adds support to our internal imports (prefixed with `#`)
const HASH_IMPORT_RE = /from\s+["'](#[^"']+)["']/gu

interface PackageJsonImports {
  [specifier: string]: Record<string, string> | undefined
}

interface PackageJson {
  imports?: PackageJsonImports
}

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

function resolveHashSpecifier(
  pkg: PackageJson,
  specifier: string,
): string | null {
  let best: { specificity: number; resolved: string } | null = null
  for (const [pattern, conditions] of Object.entries(pkg.imports ?? {})) {
    const target =
      conditions?.['default'] ??
      conditions?.['import'] ??
      conditions?.['require'] ??
      conditions?.['node']
    if (!target) continue
    if (pattern === specifier) return target
    const starIdx = pattern.indexOf('*')
    if (starIdx === -1) continue
    const prefix = pattern.slice(0, starIdx)
    const suffix = pattern.slice(starIdx + 1)
    if (
      specifier.startsWith(prefix) &&
      specifier.endsWith(suffix) &&
      specifier.length >= prefix.length + suffix.length
    ) {
      const specificity = prefix.length + suffix.length
      if (!best || specificity > best.specificity) {
        const middle = specifier.slice(
          prefix.length,
          specifier.length - suffix.length,
        )
        best = { specificity, resolved: target.replace('*', middle) }
      }
    }
  }
  return best?.resolved ?? null
}

async function findHashImportTargets(relPath: string): Promise<string[]> {
  const pkgRoot = ownerPackageRoot(relPath)
  if (!pkgRoot) return []
  const absPath = join(base, relPath)
  const st = await lstat(absPath)
  if (!st.isFile() || !relPath.endsWith('.js')) return []

  const content = await readFile(absPath, 'utf8')
  const pkg = await loadPkgJson(pkgRoot)
  return [...content.matchAll(HASH_IMPORT_RE)]
    .map((m) => resolveHashSpecifier(pkg, m[1] ?? ''))
    .filter((target) => target != null)
    .map((target) => join(pkgRoot, target))
}

async function traceRound(
  toTrace: string[],
  knownEntries: Set<string>,
  allFiles: Set<string>,
): Promise<Set<string>> {
  if (toTrace.length === 0) return allFiles

  const { fileList } = await nodeFileTrace(toTrace, { base })
  for (const f of fileList) allFiles.add(f)

  const candidates = await Promise.all(
    [...fileList].map((relPath) => findHashImportTargets(relPath)),
  )
  const newEntries: string[] = []
  for (const resolvedAbs of candidates.flat()) {
    if (!knownEntries.has(resolvedAbs)) {
      knownEntries.add(resolvedAbs)
      newEntries.push(resolvedAbs)
    }
  }
  return traceRound(newEntries, knownEntries, allFiles)
}

function traceUntilStable(seedEntries: Set<string>): Promise<Set<string>> {
  return traceRound([...seedEntries], new Set(seedEntries), new Set())
}

const entries = new Set<string>()
for await (const f of glob('dist/**/*.js', { cwd: packageDir })) {
  entries.add(`${packageDir}/${f}`)
}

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
  }
}

await Promise.all([...fileList].map((file) => copyTracedFile(file)))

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
    const selfName = pkgName.split('/').pop()
    const siblings: string[] = []
    for await (const entry of glob(siblingGlob, { cwd: siblingsDir })) {
      if (entry !== selfName) siblings.push(entry)
    }
    await Promise.all(
      siblings.map((entry) => unionPackage(join(siblingsDir, entry))),
    )
  }),
)

console.log(`nft-prune: wrote pruned tree to ${outDir}`)
