import type * as z from 'zod'

import { ErrorCode } from '@rblocks/core/errors'
import { SafeError } from 'postgraphile/grafast'

export function invalidInput(fieldErrors: { path: string; message: string }[]) {
  return new SafeError('Invalid input', {
    code: ErrorCode.InvalidInput,
    fieldErrors,
  })
}

/** Parses GraphQL input with `schema`, answering a failure as invalid input with one error per field. */
export function parse<S extends z.ZodType>(schema: S, input: unknown) {
  const parsed = schema.safeParse(input)
  if (!parsed.success) {
    throw invalidInput(
      parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    )
  }
  return parsed.data
}
