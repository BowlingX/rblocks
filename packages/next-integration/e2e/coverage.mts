import libCoverage from 'istanbul-lib-coverage'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { readdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import v8toIstanbul from 'v8-to-istanbul'

type FunctionCoverage = Parameters<
  ReturnType<typeof v8toIstanbul>['applyCoverage']
>[0]

interface ScriptCoverage {
  url: string
  functions: FunctionCoverage
}

interface SourceMap {
  version: 3
  sources: string[]
  names: string[]
  mappings: string
  sourceRoot?: string
}

interface ServerDump {
  result: ScriptCoverage[]
  'source-map-cache'?: Record<string, { data: SourceMap | null }>
}

const app = fileURLToPath(new URL('../', import.meta.url))
const packages = path.join(app, '../')
const build = path.join(app, '.next-e2e')
const directory = path.join(app, 'coverage/e2e')
const turbopackProject = /^turbopack:\/\/\/\[project\]\//u
const sourceMappingUrl = /\/\/# sourceMappingURL=(\S+)\s*$/u

const isAppSource = (file: string) =>
  file.startsWith(packages) &&
  file.includes(`${path.sep}src${path.sep}`) &&
  !file.includes(`${path.sep}node_modules${path.sep}`)

function sourcePath(source: string) {
  if (source.startsWith('file://')) return fileURLToPath(source)
  return turbopackProject.test(source)
    ? path.join(packages, '..', source.replace(turbopackProject, ''))
    : source
}

const fileSources = (map: SourceMap): SourceMap => ({
  ...map,
  sources: map.sources.map((source) => pathToFileURL(sourcePath(source)).href),
})

const coverage = libCoverage.createCoverageMap({})

async function convert(
  file: string,
  map: SourceMap,
  functions: FunctionCoverage,
) {
  const sourcemap = fileSources(map)
  if (!sourcemap.sources.some((source) => isAppSource(fileURLToPath(source))))
    return
  const converter = v8toIstanbul(
    file,
    0,
    { source: await readFile(file, 'utf8'), sourceMap: { sourcemap } },
    (source) => !isAppSource(sourcePath(source)),
  )
  await converter.load()
  converter.applyCoverage(functions)
  coverage.merge(converter.toIstanbul())
}

async function convertServer(dumpFile: string) {
  const dump = JSON.parse(await readFile(dumpFile, 'utf8')) as ServerDump
  const maps = new Map(
    Object.entries(dump['source-map-cache'] ?? {}).map(([url, { data }]) => [
      decodeURIComponent(url),
      data,
    ]),
  )
  const buildUrl = pathToFileURL(build).href
  await Promise.all(
    dump.result.map(async (script) => {
      const map = maps.get(decodeURIComponent(script.url))
      if (map?.sources && script.url.startsWith(buildUrl))
        await convert(fileURLToPath(script.url), map, script.functions)
    }),
  )
}

async function convertBrowser(entriesFile: string) {
  const entries = JSON.parse(
    await readFile(entriesFile, 'utf8'),
  ) as ScriptCoverage[]
  await Promise.all(
    entries.map(async (entry) => {
      const file = path.join(
        build,
        new URL(entry.url).pathname.replace(/^\/_next\//u, ''),
      )
      const mapName = sourceMappingUrl.exec(await readFile(file, 'utf8'))?.[1]
      if (mapName)
        await convert(
          file,
          JSON.parse(
            await readFile(path.join(path.dirname(file), mapName), 'utf8'),
          ) as SourceMap,
          entry.functions,
        )
    }),
  )
}

const jsonFiles = async (folder: string) =>
  existsSync(folder)
    ? (await readdir(folder))
        .filter((file) => file.endsWith('.json'))
        .map((file) => path.join(folder, file))
    : []

await rm(directory, { recursive: true, force: true })
const result = spawnSync(
  process.execPath,
  [
    fileURLToPath(import.meta.resolve('@playwright/test/cli')),
    'test',
    ...process.argv.slice(2),
  ],
  {
    cwd: app,
    env: { ...process.env, RBLOCKS_E2E_COVERAGE: '1', RBLOCKS_E2E_DEV: '0' },
    stdio: 'inherit',
  },
)
if (result.error) throw result.error
if (result.status !== 0) process.exit(result.status ?? 1)

const serverDumps = await jsonFiles(path.join(directory, 'raw'))
if (serverDumps.length === 0)
  throw new Error('Next.js did not produce server coverage')
await Promise.all([
  ...serverDumps.map((dump) => convertServer(dump)),
  ...(await jsonFiles(path.join(directory, 'browser'))).map((entries) =>
    convertBrowser(entries),
  ),
])

coverage.filter((file) => existsSync(file))
await writeFile(
  path.join(directory, 'coverage-final.json'),
  JSON.stringify(coverage.toJSON()),
)
console.log(
  `E2E coverage for ${coverage.files().length} source files: packages/next-integration/coverage/e2e/coverage-final.json`,
)
