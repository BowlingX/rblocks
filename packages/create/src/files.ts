import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

export type Tokens = Record<string, string>

export function listFiles(dir: string) {
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
}

export const relativeFiles = (dir: string) =>
  listFiles(dir).map((file) =>
    path.relative(dir, file).replaceAll(path.sep, '/'),
  )

export function replaceTokens(source: string, tokens: Tokens) {
  return Object.entries(tokens).reduce(
    (text, [from, to]) => text.replaceAll(from, () => to),
    source,
  )
}

export function renderFile(file: string, tokens: Tokens) {
  const contents = readFileSync(file)
  const source = contents.toString('utf8')
  const rendered = replaceTokens(source, tokens)
  return rendered === source ? contents : Buffer.from(rendered)
}

export function replaceInFiles(dir: string, tokens: Tokens) {
  for (const file of listFiles(dir)) {
    const source = readFileSync(file, 'utf8')
    const replaced = replaceTokens(source, tokens)
    if (replaced !== source) writeFileSync(file, replaced)
  }
}

export function withLines(source: string, lines: string[]) {
  const present = new Set(source.split(/\r?\n/u))
  const missing = lines.filter((line) => !present.has(line))
  if (missing.length === 0) return source
  const separator = source === '' || source.endsWith('\n') ? '' : '\n'
  return `${source}${separator}${missing.join('\n')}\n`
}

export function withSections(source: string, sections: string[]) {
  const present = new Set(source.split(/\r?\n/u))
  const missing = sections.filter(
    (section) => !present.has(section.split('\n', 1)[0] ?? ''),
  )
  if (missing.length === 0) return source
  return `${[source, ...missing]
    .map((part) => part.trimEnd())
    .filter(Boolean)
    .join('\n\n')}\n`
}
