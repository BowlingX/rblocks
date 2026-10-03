import {
  getFieldMeta,
  getSchemaAtPath,
  unwrapZodSchema,
} from '@rblocks/core/schema/meta'
import { isPlainObject } from 'es-toolkit'
import * as z from 'zod'

function childPath(path: string, key: string) {
  return path ? `${path}.${key}` : key
}

/** `""` on a nullable text field, where the editor stores "no value" as `null`. Richtext is checked on its own. */
export function blankStringProblems(
  schema: z.ZodType,
  value: unknown,
  path = '',
): string[] {
  if (value === '') {
    return unwrapZodSchema(schema) instanceof z.ZodString &&
      schema.safeParse(null).success
      ? [`"${path}" cannot be "": write null to leave it empty.`]
      : []
  }
  if (!Array.isArray(value) && !isPlainObject(value)) return []
  if (getFieldMeta(schema)?.widget === 'richtext') return []
  return Object.entries(value).flatMap(([key, entry]) => {
    const child = getSchemaAtPath(schema, [key])
    return child ? blankStringProblems(child, entry, childPath(path, key)) : []
  })
}
