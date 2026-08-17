import type { JSONContent } from '@tiptap/core'

export function isProseMirrorJson(value: unknown): value is JSONContent {
  if (value == null || typeof value !== 'object') return false
  const obj = value as Record<string, unknown>
  return (
    typeof obj['type'] === 'string' &&
    obj['type'] === 'doc' &&
    (obj['content'] === undefined || Array.isArray(obj['content']))
  )
}

export function hasProseMirrorContent(value: { content?: unknown }) {
  return Array.isArray(value.content) && value.content.length > 0
}

/** Undefined for an empty doc: TipTap seeds the field's own first block instead. */
export function editorContentFrom(value: unknown) {
  return isProseMirrorJson(value) && hasProseMirrorContent(value)
    ? value
    : undefined
}
