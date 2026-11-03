import { cpSync, rmSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const site = path.join(root, 'site')

const layout = [
  ['packages/docs/out', '.'],
  ['packages/core/storybook-static', 'storybook'],
  ['packages/mcp/storybook-static', 'storybook/mcp'],
  ['packages/native-bridge/storybook-static', 'storybook/native-bridge'],
] as const

rmSync(site, { recursive: true, force: true })
for (const [from, to] of layout) {
  cpSync(path.join(root, from), path.join(site, to), { recursive: true })
}
