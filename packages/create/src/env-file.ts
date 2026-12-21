import { readFileSync, writeFileSync } from 'node:fs'

const ENV_LINE = /^(#\s*)?([A-Z][A-Z0-9_]*)=/u

function parseLine(line: string) {
  const [, comment, key = ''] = ENV_LINE.exec(line) ?? []
  return { line, key, active: key !== '' && comment === undefined }
}

export function renderEnv(template: string, values: Record<string, string>) {
  const lines = template
    .trimEnd()
    .split('\n')
    .map((line) => parseLine(line))
  const assigned = new Set(
    lines.filter(({ active }) => active).map(({ key }) => key),
  )
  const rendered = lines.map(({ line, key, active }) => {
    if (!(key in values) || (!active && assigned.has(key))) return line
    assigned.add(key)
    return `${key}=${values[key]}`
  })
  const missing = Object.entries(values)
    .filter(([key]) => !assigned.has(key))
    .map(([key, value]) => `${key}=${value}`)
  return `${[...rendered, ...missing].join('\n')}\n`
}

export function upsertEnv(file: string, values: Record<string, string>) {
  writeFileSync(file, renderEnv(readFileSync(file, 'utf8'), values))
}
