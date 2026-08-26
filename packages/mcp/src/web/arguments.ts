import { z } from 'zod'

import { errorResult } from '#tools/result.js'

export function invalidArguments(error: z.ZodError) {
  return errorResult(`Invalid arguments: ${z.prettifyError(error)}`)
}
