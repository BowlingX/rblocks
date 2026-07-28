/**
 * The tool-result envelope. `content` carries the same value as
 * `structuredContent` because a client that does not read structured output
 * sees only the text block.
 */
export function jsonResult(value: unknown) {
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(value) }],
    structuredContent: value as Record<string, unknown>,
  }
}

export function errorResult(text: string) {
  return { isError: true, content: [{ type: 'text' as const, text }] }
}
