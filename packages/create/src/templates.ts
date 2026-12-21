import { readFileSync } from 'node:fs'
import path from 'node:path'

export const templatesDir = path.join(import.meta.dirname, '..', 'templates')

export const readTemplate = (file: string) =>
  readFileSync(path.join(templatesDir, 'next', file), 'utf8')
