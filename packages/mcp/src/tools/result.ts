import type { CapturedImage } from './render/target.js'

export const TOOL_ERROR_META = 'io.rblocks/tool-error'

export const ToolErrorCode = {
  NothingPublished: 'NOTHING_PUBLISHED',
  DocumentUnreadable: 'DOCUMENT_UNREADABLE',
  NodeMissing: 'NODE_MISSING',
  RowMissing: 'ROW_MISSING',
  RowIsFolder: 'ROW_IS_FOLDER',
  Unauthenticated: 'UNAUTHENTICATED',
  SecondFactorRequired: 'SECOND_FACTOR_REQUIRED',
  Forbidden: 'FORBIDDEN',
  RateLimited: 'RATE_LIMITED',
  Unavailable: 'UNAVAILABLE',
  ToolFailed: 'TOOL_FAILED',
} as const

export type ToolErrorCode = (typeof ToolErrorCode)[keyof typeof ToolErrorCode]

const CODES: ToolErrorCode[] = Object.values(ToolErrorCode)

export function toolErrorCodeOf(value: unknown) {
  return CODES.find((code) => code === value) ?? null
}

/** A deliberate, model-facing failure: its message is forwarded verbatim; other thrown errors are redacted. */
export class ToolError extends Error {
  constructor(
    message: string,
    readonly code?: ToolErrorCode,
  ) {
    super(message)
  }
}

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

export function imageResult({ data, mimeType, ...size }: CapturedImage) {
  const text = `${size.width}×${size.height} px${size.cropped ? ', cropped at the bottom' : ''}.`
  return {
    content: [
      { type: 'image' as const, data, mimeType },
      { type: 'text' as const, text },
    ],
    structuredContent: size,
  }
}
