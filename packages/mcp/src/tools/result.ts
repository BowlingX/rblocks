import type { ToolErrorCode } from './tool-error.js'

import { TOOL_ERROR_META } from './tool-error.js'

/** `content` mirrors `structuredContent` because a client without structured output sees only text. */
export function jsonResult<Value>(value: Value, text = JSON.stringify(value)) {
  return {
    content: [{ type: 'text' as const, text }],
    structuredContent: value,
  }
}

export function errorResult(text: string, code?: ToolErrorCode) {
  return {
    isError: true as const,
    content: [{ type: 'text' as const, text }],
    ...(code && { _meta: { [TOOL_ERROR_META]: code } }),
  }
}
