import * as z from 'zod'

import { toolFailure } from '#tools/failure-text.js'
import { errorResult } from '#tools/result.js'

export const READ_ONLY = { readOnlyHint: true, idempotentHint: true } as const

export function invalidArguments(error: z.ZodError) {
  return errorResult(`Invalid arguments: ${z.prettifyError(error)}`)
}

export function guarded<TInput, TResult>(
  name: string,
  execute: (input: TInput) => TResult | Promise<TResult>,
) {
  return async (input: TInput) => {
    try {
      return await execute(input)
    } catch (error) {
      const { text, code } = toolFailure(name, error)
      return errorResult(text, code)
    }
  }
}
