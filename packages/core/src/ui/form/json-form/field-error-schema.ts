import { type ErrorSchema, ErrorSchemaBuilder } from '@rjsf/utils'

import type { FieldError } from '#errors/field-errors.js'

export function fieldErrorSchema(
  message: string,
  field?: string,
): ErrorSchema<unknown> {
  return fieldErrorsSchema([{ path: field ?? '', message }])
}

export function fieldErrorsSchema(
  errors: readonly FieldError[],
): ErrorSchema<unknown> {
  const builder = new ErrorSchemaBuilder()
  for (const { path, message } of errors) {
    if (path) builder.addErrors(message, path)
    else builder.addErrors(message)
  }
  return builder.ErrorSchema
}
