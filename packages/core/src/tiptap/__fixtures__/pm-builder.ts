import type { ProseMirrorJSON } from '#schema'

export const pm = {
  doc: (...content: ProseMirrorJSON[]): ProseMirrorJSON => ({
    type: 'doc',
    content,
  }),
  p: (text: string): ProseMirrorJSON => ({
    type: 'paragraph',
    content: text ? [{ type: 'text', text }] : [],
  }),
  h: (level: number, text: string): ProseMirrorJSON => ({
    type: 'heading',
    attrs: { level },
    content: [{ type: 'text', text }],
  }),
}
