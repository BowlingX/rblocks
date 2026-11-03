import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import {
  FIXTURE_DIR,
  FIXTURES_ROOT,
  MAJOR_PREFIX,
  protocolArtifacts,
} from '#protocol/__fixtures__/artifacts.js'

const root = path.resolve(import.meta.dirname, '..')
const fixturesRoot = path.join(root, FIXTURES_ROOT)

const stale = readdirSync(fixturesRoot)
  .filter((dir) => !dir.startsWith(MAJOR_PREFIX))
  .map((dir) => path.join(fixturesRoot, dir))

for (const dir of [...stale, path.join(root, FIXTURE_DIR)]) {
  rmSync(dir, { recursive: true, force: true })
}

for (const [file, content] of Object.entries(protocolArtifacts())) {
  const target = path.join(root, file)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, `${JSON.stringify(content, null, 2)}\n`)
}
