import { z } from 'zod'

import { walkZodWrappers } from '#schema/schema-utils.js'

export type EmptyValue =
  | { type: 'null' }
  | { type: 'undefined' }
  | { type: 'value'; value: unknown }

export function getEmptyValue(schema: z.ZodType): EmptyValue | false {
  let isNullable = false
  let isOptional = false
  let defaultValue: unknown = undefined
  let hasDefault = false

  walkZodWrappers(schema, (current) => {
    if (current instanceof z.ZodNullable) isNullable = true
    else if (current instanceof z.ZodOptional) isOptional = true
    else if (current instanceof z.ZodDefault) {
      hasDefault = true
      defaultValue = (current as z.ZodDefault<z.ZodType>)._zod.def.defaultValue
    }
  })

  if (isNullable) return { type: 'null' }
  if (isOptional) return { type: 'undefined' }
  if (hasDefault) return { type: 'value', value: defaultValue }
  return false
}
