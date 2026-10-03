import { readFileSync } from 'node:fs'
import * as z from 'zod'

export const Strings = z.record(z.string(), z.string())

export function readJson<T extends z.ZodType>(file: string, schema: T) {
  return schema.parse(JSON.parse(readFileSync(file, 'utf8')))
}
