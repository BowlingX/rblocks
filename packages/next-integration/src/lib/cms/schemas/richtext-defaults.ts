import type { ProseMirrorNode } from '@rblocks/core/schema'

export function inline(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'inlineSpan', content: [{ type: 'text', text }] }],
  }
}

export function heading(text: string, level = 1) {
  return {
    type: 'doc',
    content: [
      { type: 'heading', attrs: { level }, content: [{ type: 'text', text }] },
    ],
  }
}

export function paragraph(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  }
}

export function bulletList(...items: string[]) {
  return {
    type: 'doc',
    content: [
      {
        type: 'bulletList',
        content: items.map((text) => ({
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
        })),
      },
    ],
  }
}

export function blocks(...docs: ProseMirrorNode[]): ProseMirrorNode {
  return { type: 'doc', content: docs.flatMap((doc) => doc.content ?? []) }
}
