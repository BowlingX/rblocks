import type * as z from 'zod'

import { ErrorCode, type FieldError } from '@rblocks/core/errors'
import { SafeError } from 'postgraphile/grafast'

const MAX_FIELD_ERRORS = 50

export interface Problem {
  path: readonly PropertyKey[]
  message: string
}

export function invalidInput(problems: readonly Problem[]) {
  return new SafeError('Invalid input', {
    code: ErrorCode.InvalidInput,
    fieldErrors: problems
      .slice(0, MAX_FIELD_ERRORS)
      .map(({ path, message }): FieldError => ({
        path: path.join('.'),
        message,
      })),
  })
}

const issuesOf = (error: z.ZodError) =>
  error.issues.flatMap((issue): Problem[] =>
    issue.code === 'unrecognized_keys'
      ? issue.keys.map((key) => ({
          path: [...issue.path, key],
          message: 'Unknown field',
        }))
      : [{ path: issue.path, message: issue.message }],
  )

/** The problems `schema` finds in `input`, one per field; empty when it fits. */
export function schemaProblems(schema: z.ZodType, input: unknown) {
  const parsed = schema.safeParse(input)
  return parsed.success ? [] : issuesOf(parsed.error)
}

/** Parses GraphQL input with `schema`, answering a failure as invalid input with one error per field. */
export function parse<S extends z.ZodType>(schema: S, input: unknown) {
  const parsed = schema.safeParse(input)
  if (!parsed.success) throw invalidInput(issuesOf(parsed.error))
  return parsed.data
}
