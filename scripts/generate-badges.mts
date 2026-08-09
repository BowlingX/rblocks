import { execFileSync } from 'node:child_process'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import path from 'node:path'

type CoverageSummary = { total: { lines: { covered: number; total: number } } }
type StylingHealth = { styling_health: { score: number; grade: string } }

const readCoverageMap = (file: string): Record<string, unknown> =>
  JSON.parse(readFileSync(file, 'utf8'), (_key, value: unknown) =>
    typeof value === 'number' ? Math.max(0, value) : value,
  )

const root = path.join(import.meta.dirname, '..')
const packagesDir = path.join(root, 'packages')
const badgesDir = path.join(root, '.github', 'badges')

const coverageByPackage = new Map<string, number>()
const merged: Record<string, unknown> = {}
for (const pkg of readdirSync(packagesDir)) {
  const dir = path.join(packagesDir, pkg, 'coverage')
  if (!existsSync(path.join(dir, 'coverage-summary.json'))) continue
  const summary: CoverageSummary = JSON.parse(
    readFileSync(path.join(dir, 'coverage-summary.json'), 'utf8'),
  )
  const { covered, total } = summary.total.lines
  coverageByPackage.set(pkg, (covered / total) * 100)
  Object.assign(merged, readCoverageMap(path.join(dir, 'coverage-final.json')))
}

if (coverageByPackage.size === 0) {
  console.error(
    'generate-badges: no coverage found — run `pnpm test-ci` (and `pnpm test-db-ci`) first',
  )
  process.exit(1)
}

const mergedDir = path.join(root, 'coverage', 'merged')
mkdirSync(mergedDir, { recursive: true })
const mergedCoverage = path.join(mergedDir, 'coverage-final.json')
writeFileSync(mergedCoverage, JSON.stringify(merged))

const coverageColor = (value: number): string => {
  if (value >= 90) return '#4c1'
  if (value >= 80) return '#97ca00'
  if (value >= 60) return '#dfb317'
  return '#e05d44'
}

const gradeColor = (grade: string): string =>
  ({ A: '#4c1', B: '#97ca00', C: '#dfb317', D: '#e05d44' })[grade] ?? '#e05d44'

const fallow = (args: string[]): string =>
  execFileSync('pnpm', ['exec', 'fallow', ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 600_000,
    maxBuffer: 32 * 1024 * 1024,
  }).trim()

const text = (content: string, x: number, w: number): string =>
  `<text x="${x}" y="15" fill="#010101" fill-opacity=".3" textLength="${w}">${content}</text>` +
  `<text x="${x}" y="14" textLength="${w}">${content}</text>`

const badge = (label: string, value: string, color: string): string => {
  const labelWidth = Math.round(label.length * 6.7) + 12
  const valueWidth = Math.round(value.length * 6.7) + 12
  const width = labelWidth + valueWidth
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" role="img" aria-label="${label}: ${value}">` +
    `<title>${label}: ${value}</title>` +
    `<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>` +
    `<clipPath id="r"><rect width="${width}" height="20" rx="3" fill="#fff"/></clipPath>` +
    `<g clip-path="url(#r)">` +
    `<rect width="${labelWidth}" height="20" fill="#555"/>` +
    `<rect x="${labelWidth}" width="${valueWidth}" height="20" fill="${color}"/>` +
    `<rect width="${width}" height="20" fill="url(#s)"/>` +
    `</g>` +
    `<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" text-rendering="geometricPrecision">` +
    text(label, labelWidth / 2, labelWidth - 10) +
    text(value, labelWidth + valueWidth / 2, valueWidth - 10) +
    `</g></svg>`
  )
}

mkdirSync(badgesDir, { recursive: true })

for (const [pkg, pct] of coverageByPackage) {
  const value = `${pct.toFixed(1)}%`
  writeFileSync(
    path.join(badgesDir, `coverage-${pkg}.svg`),
    badge('coverage', value, coverageColor(pct)),
  )
  console.log(`generate-badges: ${pkg} coverage ${value}`)
}

const health = fallow([
  'health',
  '--score',
  '--report-only',
  '-q',
  '--format',
  'badge',
  '--coverage',
  mergedCoverage,
])

if (!health.startsWith('<svg')) {
  console.error('generate-badges: fallow did not return an SVG badge')
  process.exit(1)
}

writeFileSync(path.join(badgesDir, 'health.svg'), `${health}\n`)
console.log('generate-badges: health badge written')

const { styling_health: styling }: StylingHealth = JSON.parse(
  fallow(['health', '--css', '--report-only', '-q', '--format', 'json']),
)

const stylingValue = `${styling.grade} (${Math.round(styling.score)})`
writeFileSync(
  path.join(badgesDir, 'styling.svg'),
  `${badge('fallow css', stylingValue, gradeColor(styling.grade))}\n`,
)
console.log(`generate-badges: styling badge ${stylingValue}`)
