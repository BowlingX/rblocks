import { spawnSync } from 'node:child_process'
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'

interface SourceMap {
  sources?: string[]
  sections?: { map: SourceMap }[]
}

interface CoverageFile {
  'source-map-cache'?: Record<string, { data: SourceMap | null }>
}

function normalizeSourceMap(map: SourceMap) {
  map.sources = map.sources?.map((source) => decodeURIComponent(source))
  for (const section of map.sections ?? []) normalizeSourceMap(section.map)
}

// Next's script URLs contain literal route brackets, while Node's source-map
// cache URL-encodes them. Fallow needs matching keys and decoded source paths.
// Preserve all execution counts, ranges and source-map mappings.
function normalizeCoverage(coverage: CoverageFile) {
  coverage['source-map-cache'] = Object.fromEntries(
    Object.entries(coverage['source-map-cache'] ?? {}).map(([url, entry]) => {
      if (entry.data) normalizeSourceMap(entry.data)
      return [decodeURIComponent(url), entry]
    }),
  )
  return coverage
}

const directory = new URL('../coverage/e2e/', import.meta.url)
const rawDirectory = new URL('raw/', directory)
const reportDirectory = new URL('fallow/', directory)

await rm(directory, { recursive: true, force: true })
const result = spawnSync(
  process.execPath,
  [
    fileURLToPath(import.meta.resolve('@playwright/test/cli')),
    'test',
    ...process.argv.slice(2),
  ],
  {
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    env: { ...process.env, RBLOCKS_E2E_COVERAGE: '1', RBLOCKS_E2E_DEV: '0' },
    stdio: 'inherit',
  },
)
if (result.error) throw result.error
if (result.status !== 0) process.exit(result.status ?? 1)

// Playwright has stopped the server gracefully, so Node has flushed its dump.
const files = (await readdir(rawDirectory)).filter((file) =>
  file.endsWith('.json'),
)
if (files.length === 0)
  throw new Error('Next.js did not produce server coverage')
await mkdir(reportDirectory, { recursive: true })
await Promise.all(
  files.map(async (file) => {
    const raw = JSON.parse(
      await readFile(new URL(file, rawDirectory), 'utf8'),
    ) as CoverageFile
    await writeFile(
      new URL(file, reportDirectory),
      JSON.stringify(normalizeCoverage(raw)),
    )
  }),
)

console.log(
  'Server coverage ready for Fallow: packages/next-integration/coverage/e2e/fallow',
)
