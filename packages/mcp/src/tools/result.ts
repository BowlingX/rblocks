/** `content` mirrors `structuredContent` because a client without structured output sees only text. */
export function jsonResult<Value>(value: Value, text = JSON.stringify(value)) {
  return {
    content: [{ type: 'text' as const, text }],
    structuredContent: value,
  }
}

export function errorResult(text: string) {
  return { isError: true as const, content: [{ type: 'text' as const, text }] }
}
