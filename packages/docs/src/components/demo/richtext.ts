import type { ProseMirrorJSON } from '@rblocks/core/schema'

import { singleBlockNodeName } from '@rblocks/core/tiptap/extensions'

export type RichTextTag = 'inline' | 'heading' | 'paragraph'

export function rt(
  tag: RichTextTag,
  text?: string,
  level?: number,
): ProseMirrorJSON {
  return {
    type: 'doc',
    content: [
      {
        type: singleBlockNodeName(tag),
        ...(tag === 'heading' ? { attrs: { level: level ?? 1 } } : {}),
        content: text ? [{ type: 'text', text }] : [],
      },
    ],
  }
}

export function rtEmpty(tag: RichTextTag, level?: number): ProseMirrorJSON {
  return rt(tag, undefined, level)
}
