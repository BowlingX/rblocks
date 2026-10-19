import { globSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

import { mergeCoverageFiles } from './coverage-map.mts'

const [output, ...directories] = process.argv.slice(2)
if (!output || directories.length === 0) {
  console.error(
    'Usage: node scripts/merge-coverage.mts <output.json> <directory>...',
  )
  process.exit(1)
}

const files = directories.flatMap((directory) =>
  globSync('**/coverage-final.json', {
    cwd: directory,
    exclude: ['**/node_modules/**'],
  }).map((file) => path.join(directory, file)),
)
const map = mergeCoverageFiles(files)

if (files.length === 0) {
  console.log('No coverage-final.json found; nothing merged.')
} else {
  mkdirSync(path.dirname(output), { recursive: true })
  writeFileSync(output, JSON.stringify(map.toJSON()))
  console.log(
    `Merged ${files.length} coverage maps (${map.files().length} files) into ${output}`,
  )
}
