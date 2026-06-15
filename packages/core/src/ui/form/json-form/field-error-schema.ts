import { type ErrorSchema, ErrorSchemaBuilder } from '@rjsf/utils'

export function fieldErrorSchema(
  message: string,
  field?: string,
): ErrorSchema<unknown> {
  const builder = new ErrorSchemaBuilder()
  if (field) {
    builder.addErrors(message, field)
  } else {
    builder.addErrors(message)
  }
  return builder.ErrorSchema
}
