import { z } from 'zod'

import { toolFailureText } from '#tools/failure-text.js'
import { errorResult } from '#tools/result.js'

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
      return errorResult(toolFailureText(name, error))
    }
  }
}
