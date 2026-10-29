import type { MessageDescriptor } from 'react-intl'

import { ToolErrorCode, toolErrorCodeOf } from '#tools/result.js'

import type { ToolResultParams } from '../bridge/host-types.js'

import { messages } from '../app.lang.js'
import {
  textOfToolResult,
  toolErrorCodeOfResult,
} from '../bridge/tool-result-target.js'

const PROBLEMS: Record<ToolErrorCode, MessageDescriptor> = {
  [ToolErrorCode.NothingPublished]: messages.nothingPublished,
  [ToolErrorCode.DocumentUnreadable]: messages.documentUnreadable,
  [ToolErrorCode.NodeMissing]: messages.nodeMissing,
  [ToolErrorCode.RowMissing]: messages.rowMissing,
  [ToolErrorCode.RowIsFolder]: messages.rowIsFolder,
  [ToolErrorCode.Unauthenticated]: messages.unauthenticated,
  [ToolErrorCode.SecondFactorRequired]: messages.secondFactorRequired,
  [ToolErrorCode.Forbidden]: messages.forbidden,
  [ToolErrorCode.RateLimited]: messages.rateLimited,
  [ToolErrorCode.Unavailable]: messages.unavailable,
  [ToolErrorCode.ToolFailed]: messages.toolFailed,
}

function problemOfCode(code: unknown) {
  const known = toolErrorCodeOf(code)
  return known ? PROBLEMS[known] : null
}

/** The server's text stays the fallback, so a host that drops `_meta` still shows the reason. */
export function problemOfToolResult(result: ToolResultParams | null) {
  return (
    problemOfCode(toolErrorCodeOfResult(result)) ??
    textOfToolResult(result) ??
    messages.unreadable
  )
}
