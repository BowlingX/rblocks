import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import {
  FIXTURE_DIR,
  protocolArtifacts,
} from '#protocol/__fixtures__/artifacts.js'

const root = path.resolve(import.meta.dirname, '..')

rmSync(path.join(root, FIXTURE_DIR), { recursive: true, force: true })

for (const [file, content] of Object.entries(protocolArtifacts())) {
  const target = path.join(root, file)
  mkdirSync(path.dirname(target), { recursive: true })
  writeFileSync(target, `${JSON.stringify(content, null, 2)}\n`)
}
