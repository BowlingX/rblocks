import {
  copyFileSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { join, relative } from 'node:path'
import { parseArgs } from 'node:util'

interface PackageRecord {
  name: string
  version: string
  license: string
  dir: string
  licenseFiles: string[]
}

const { values } = parseArgs({
  options: {
    scan: { type: 'string' },
    lookup: { type: 'string' },
    'apk-db': { type: 'string' },
    out: { type: 'string' },
    title: { type: 'string' },
  },
})

const scanRoot = values.scan
const lookupRoot = values.lookup
const outDir = values.out
const title = values.title ?? 'container'
if (!scanRoot || !lookupRoot || !outDir) {
  console.error(
    'usage: generate-third-party-notices.mts --scan <dir> --lookup <dir> --out <dir> [--apk-db <file>] [--title <label>]',
  )
  process.exit(64)
}

function walkPackageJsons(dir: string, found: string[]) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) continue
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      walkPackageJsons(path, found)
    } else if (
      entry.name === 'package.json' &&
      path.includes('/node_modules/')
    ) {
      found.push(path)
    }
  }
  return found
}

function licenseType(entry: unknown) {
  const raw =
    entry && typeof entry === 'object' && 'type' in entry
      ? (entry as { type?: unknown }).type
      : entry
  return typeof raw === 'string' && raw.trim() ? raw.trim() : null
}

function licenseExpression(pkg: Record<string, unknown>) {
  const single = licenseType(pkg['license'])
  if (single) return single
  const legacy = pkg['licenses']
  const types = Array.isArray(legacy)
    ? legacy.map((entry) => licenseType(entry)).filter((t) => t !== null)
    : []
  return types.length > 0 ? types.join(' OR ') : 'UNKNOWN'
}

const licenseFilePattern = /^(licen[cs]e|copying|notice|patents)($|[.-])/iu

function findLicenseFiles(dir: string) {
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && licenseFilePattern.test(entry.name))
      .map((entry) => entry.name)
      .toSorted()
  } catch {
    return []
  }
}

function slug(record: PackageRecord) {
  return `${record.name.replaceAll('/', '__')}@${record.version}`
}

function collectPackages() {
  const records = new Map<string, PackageRecord>()
  for (const manifestPath of walkPackageJsons(scanRoot!, [])) {
    let pkg: Record<string, unknown>
    try {
      pkg = JSON.parse(readFileSync(manifestPath, 'utf8'))
    } catch {
      continue
    }
    const name = pkg['name']
    if (typeof name !== 'string' || name.startsWith('@rblocks/')) continue
    const version =
      typeof pkg['version'] === 'string' ? pkg['version'] : 'vendored'
    const key = `${name}@${version}`
    if (records.has(key)) continue
    const packageDir = manifestPath.slice(0, -'/package.json'.length)
    const dir = join(lookupRoot!, relative(scanRoot!, packageDir))
    records.set(key, {
      name,
      version,
      license: licenseExpression(pkg),
      dir,
      licenseFiles: findLicenseFiles(dir),
    })
  }
  return [...records.values()].toSorted((a, b) =>
    slug(a).localeCompare(slug(b)),
  )
}

interface ApkRecord {
  name: string
  version: string
  license: string
}

function parseApkDb(path: string) {
  const packages: ApkRecord[] = []
  for (const block of readFileSync(path, 'utf8').split('\n\n')) {
    const fields = new Map<string, string>()
    for (const line of block.split('\n')) {
      const separator = line.indexOf(':')
      if (separator > 0) {
        fields.set(line.slice(0, separator), line.slice(separator + 1))
      }
    }
    const name = fields.get('P')
    if (name) {
      packages.push({
        name,
        version: fields.get('V') ?? 'unknown',
        license: fields.get('L') ?? 'UNKNOWN',
      })
    }
  }
  return packages.toSorted((a, b) => a.name.localeCompare(b.name))
}

const packages = collectPackages()
const apkPackages = values['apk-db'] ? parseApkDb(values['apk-db']) : []

mkdirSync(join(outDir, 'licenses'), { recursive: true })
for (const record of packages) {
  if (record.licenseFiles.length === 0) continue
  const target = join(outDir, 'licenses', slug(record))
  mkdirSync(target, { recursive: true })
  for (const file of record.licenseFiles) {
    copyFileSync(join(record.dir, file), join(target, file))
  }
}

const byLicense = Map.groupBy(packages, (record) => record.license)
const npmSections = [...byLicense.entries()]
  .toSorted(([a], [b]) => a.localeCompare(b))
  .map(([license, group]) => {
    const items = group.map((record) => {
      const suffix =
        record.licenseFiles.length > 0
          ? `licenses/${slug(record)}/`
          : 'no license file shipped in the package'
      return `- ${record.name}@${record.version} (${suffix})`
    })
    return `### ${license} (${group.length})\n\n${items.join('\n')}`
  })

const osSection =
  apkPackages.length > 0
    ? [
        '',
        `## Operating system packages (Alpine, ${apkPackages.length})`,
        '',
        'Corresponding source for Alpine packages is available from the Alpine Linux package repositories for the pinned base image version.',
        '',
        '| Package | Version | License |',
        '| --- | --- | --- |',
        ...apkPackages.map(
          (record) =>
            `| ${record.name} | ${record.version} | ${record.license} |`,
        ),
      ]
    : []

const notices = [
  '# Third-Party Notices',
  '',
  `Generated ${new Date().toISOString().slice(0, 10)} for the rblocks ${title} container image from machine-readable package metadata.`,
  '',
  'rblocks itself is licensed under MPL-2.0, see /app/LICENSE.md. License texts shipped by the listed npm packages are collected in the licenses.tar.gz archive (the licenses/ paths below refer to entries in that archive), and a SPDX SBOM of the image contents is at sbom.spdx.json.gz.',
  '',
  `## npm packages (${packages.length})`,
  '',
  npmSections.join('\n\n'),
  ...osSection,
  '',
].join('\n')

writeFileSync(join(outDir, 'THIRD_PARTY_NOTICES.md'), notices)

const withoutText = packages.filter((r) => r.licenseFiles.length === 0).length
const unknown = packages.filter((r) => r.license === 'UNKNOWN').length
console.log(
  `third-party notices: ${packages.length} npm packages (${withoutText} without shipped license file, ${unknown} without machine-readable license), ${apkPackages.length} OS packages`,
)
