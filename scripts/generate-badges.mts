import { makeBadge } from 'badge-maker'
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
const badgesDir = path.join(root, 'coverage', 'badges')

const coverageByPackage = new Map<
  string,
  { workspace: string; coverage: number }
>()
const merged: Record<string, unknown> = {}
for (const pkg of readdirSync(packagesDir)) {
  const dir = path.join(packagesDir, pkg, 'coverage')
  if (!existsSync(path.join(dir, 'coverage-summary.json'))) continue
  const summary: CoverageSummary = JSON.parse(
    readFileSync(path.join(dir, 'coverage-summary.json'), 'utf8'),
  )
  const { name }: { name: string } = JSON.parse(
    readFileSync(path.join(packagesDir, pkg, 'package.json'), 'utf8'),
  )
  const { covered, total } = summary.total.lines
  coverageByPackage.set(pkg, {
    workspace: name,
    coverage: (covered / total) * 100,
  })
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

const GRADE_COLORS = {
  A: '#4c1',
  B: '#97ca00',
  C: '#dfb317',
  D: '#e05d44',
} as const

const coverageColor = (value: number) => {
  if (value >= 90) return GRADE_COLORS.A
  if (value >= 80) return GRADE_COLORS.B
  if (value >= 60) return GRADE_COLORS.C
  return GRADE_COLORS.D
}

const gradeColor = (grade: string) =>
  GRADE_COLORS[grade as keyof typeof GRADE_COLORS] ?? GRADE_COLORS.D

const fallow = (args: string[]) =>
  execFileSync('pnpm', ['exec', 'fallow', ...args], {
    cwd: root,
    encoding: 'utf8',
    timeout: 600_000,
    maxBuffer: 32 * 1024 * 1024,
  }).trim()

const badge = (label: string, message: string, color: string) =>
  makeBadge({ label, message, color, labelColor: '#555', style: 'flat' })

const healthBadge = (workspace?: string) => {
  const svg = fallow([
    'health',
    '--score',
    '--production',
    '--report-only',
    '-q',
    '--format',
    'badge',
    '--coverage',
    mergedCoverage,
    ...(workspace ? ['-w', workspace] : []),
  ])
  if (!svg.startsWith('<svg')) {
    console.error('generate-badges: fallow did not return an SVG badge')
    process.exit(1)
  }
  return svg
}

mkdirSync(badgesDir, { recursive: true })

for (const [pkg, { workspace, coverage }] of coverageByPackage) {
  const value = `${coverage.toFixed(1)}%`
  writeFileSync(
    path.join(badgesDir, `coverage-${pkg}.svg`),
    `${badge('coverage', value, coverageColor(coverage))}\n`,
  )
  writeFileSync(
    path.join(badgesDir, `health-${pkg}.svg`),
    `${healthBadge(workspace)}\n`,
  )
  console.log(`generate-badges: ${pkg} coverage ${value}, health badge written`)
}

writeFileSync(path.join(badgesDir, 'health.svg'), `${healthBadge()}\n`)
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
