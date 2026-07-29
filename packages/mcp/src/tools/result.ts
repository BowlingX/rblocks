/**
 * The tool-result envelope. `content` carries the same value as
 * `structuredContent` because a client that does not read structured output
 * sees only the text block.
 */
export function jsonResult<Value>(value: Value) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value) }],
    structuredContent: value,
  }
}

export function errorResult(text: string) {
  return { isError: true as const, content: [{ type: 'text' as const, text }] }
}
