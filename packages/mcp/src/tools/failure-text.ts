import { FORBIDDEN_MESSAGE } from '@rblocks/core/auth-actions'
import {
  GraphQLRequestError,
  isForbiddenError,
  isUnauthenticatedError,
} from '@rblocks/core/cms'
import { ErrorCode } from '@rblocks/core/errors'

import { ToolError } from './tool-error.js'

export const UNAUTHENTICATED_TOOL_MESSAGE =
  'The request was not authenticated; the access token may have expired. Re-authenticate and try again.'

const FORWARDABLE_CODES = new Set<string>(Object.values(ErrorCode))

function maskedBackendMessage(error: unknown): string | null {
  if (!(error instanceof GraphQLRequestError)) return null
  const known = error.errors.filter(
    (entry) => entry.code && FORWARDABLE_CODES.has(entry.code),
  )
  if (known.length === 0) return null
  return known.map((entry) => entry.message).join(' ')
}

export function toolFailureText(toolName: string, error: unknown): string {
  if (error instanceof ToolError) return error.message
  if (isUnauthenticatedError(error)) return UNAUTHENTICATED_TOOL_MESSAGE
  if (isForbiddenError(error)) return FORBIDDEN_MESSAGE
  return (
    maskedBackendMessage(error) ??
    `The ${toolName} tool failed unexpectedly. The error was logged on the server. Try again, or take a different approach.`
  )
}
