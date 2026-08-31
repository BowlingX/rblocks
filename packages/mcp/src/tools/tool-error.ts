export const TOOL_ERROR_META = 'io.rblocks/tool-error'

export const ToolErrorCode = {
  NothingPublished: 'NOTHING_PUBLISHED',
  DocumentUnreadable: 'DOCUMENT_UNREADABLE',
  NodeMissing: 'NODE_MISSING',
  RowMissing: 'ROW_MISSING',
  RowIsFolder: 'ROW_IS_FOLDER',
  Unauthenticated: 'UNAUTHENTICATED',
  Forbidden: 'FORBIDDEN',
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
