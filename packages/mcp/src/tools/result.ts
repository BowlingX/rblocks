/** `content` mirrors `structuredContent` because a client without structured output sees only text. */
export function jsonResult<Value>(value: Value) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value) }],
    structuredContent: value,
  }
}

export function errorResult(text: string) {
  return { isError: true as const, content: [{ type: 'text' as const, text }] }
}
