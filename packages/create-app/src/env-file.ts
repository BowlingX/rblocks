import { readFileSync, writeFileSync } from 'node:fs'

const ENV_LINE = /^(?:#\s*)?([A-Z][A-Z0-9_]*)=/u

export function renderEnv(template: string, values: Record<string, string>) {
  const pending = new Map(Object.entries(values))
  const lines = template
    .trimEnd()
    .split('\n')
    .map((line) => {
      const key = ENV_LINE.exec(line)?.[1]
      if (key === undefined || !pending.has(key)) return line
      const value = pending.get(key)
      pending.delete(key)
      return `${key}=${value}`
    })
  for (const [key, value] of pending) lines.push(`${key}=${value}`)
  return `${lines.join('\n')}\n`
}

export function upsertEnv(file: string, values: Record<string, string>) {
  writeFileSync(file, renderEnv(readFileSync(file, 'utf8'), values))
}
