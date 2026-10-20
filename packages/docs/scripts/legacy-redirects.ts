import { existsSync, globSync, mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const out = path.join(import.meta.dirname, '..', 'out')
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ''

for (const page of globSync('*/**/index.html', {
  cwd: path.join(out, 'docs'),
})) {
  const slug = path.dirname(page)
  const stub = path.join(out, page)
  if (existsSync(stub)) continue

  const target = `${basePath}/docs/${slug}/`
  mkdirSync(path.dirname(stub), { recursive: true })
  writeFileSync(
    stub,
    `<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0;url=${target}"><a href="${target}">${target}</a>\n`,
  )
}
