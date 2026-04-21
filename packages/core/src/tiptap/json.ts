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
