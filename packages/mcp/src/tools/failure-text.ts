import { FORBIDDEN_MESSAGE } from '@rblocks/core/auth-actions'
import {
  GraphQLRequestError,
  hasErrorCode,
  isForbiddenError,
  isTransientRequestError,
  isUnauthenticatedError,
  rateLimitWaitOf,
} from '@rblocks/core/cms'
import { ErrorCode } from '@rblocks/core/errors'

import { ToolError, ToolErrorCode } from './result.js'

export const UNAUTHENTICATED_TOOL_MESSAGE =
  'The request was not authenticated; the access token may have expired. Re-authenticate and try again.'

const FORWARDABLE_CODES = new Set<string>(Object.values(ErrorCode))

/** The messages of the entries with a known code, each with its reason; null without any. */
export function maskedBackendMessage(error: unknown) {
  if (!(error instanceof GraphQLRequestError)) return null
  const known = error.errors.filter(
    (entry) => entry.code && FORWARDABLE_CODES.has(entry.code),
  )
  if (known.length === 0) return null
  return known
    .map((entry) =>
      entry.reason ? `${entry.message} (${entry.reason})` : entry.message,
    )
    .join(' ')
}

/** For `.catch`: a refusal with `code` becomes a tool error reading `message`. */
export const refusalAs =
  (code: string, message: string) => (error: unknown) => {
    throw hasErrorCode(error, code) ? new ToolError(message) : error
  }

/** The text is model-facing prose; the code is what the preview app localizes for a human. */
export function toolFailure(toolName: string, error: unknown) {
  if (error instanceof ToolError) {
    return { text: error.message, code: error.code }
  }
  if (isUnauthenticatedError(error)) {
    return {
      text: UNAUTHENTICATED_TOOL_MESSAGE,
      code: ToolErrorCode.Unauthenticated,
    }
  }
  if (isForbiddenError(error)) {
    return { text: FORBIDDEN_MESSAGE, code: ToolErrorCode.Forbidden }
  }
  const masked = maskedBackendMessage(error)
  if (masked) return { text: masked }
  const waitMs = rateLimitWaitOf(error)
  if (waitMs !== null) {
    return {
      text: `The rblocks backend is rate limiting requests and asked to wait ${Math.ceil(waitMs / 1000)} seconds. Try again after that.`,
      code: ToolErrorCode.RateLimited,
    }
  }
  if (isTransientRequestError(error)) {
    return {
      text: 'The rblocks backend could not be reached or failed to answer. Try again shortly.',
      code: ToolErrorCode.Unavailable,
    }
  }
  return {
    text: `The ${toolName} tool failed unexpectedly. The error was logged on the server. Try again, or take a different approach.`,
    code: ToolErrorCode.ToolFailed,
  }
}
