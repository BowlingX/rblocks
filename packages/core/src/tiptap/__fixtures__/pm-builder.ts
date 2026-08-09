import type { ProseMirrorJSON } from '#schema'

export const pm = {
  doc: (...content: ProseMirrorJSON[]) => ({
    type: 'doc',
    content,
  }),
  p: (text: string) => ({
    type: 'paragraph',
    content: text ? [{ type: 'text', text }] : [],
  }),
  h: (level: number, text: string) => ({
    type: 'heading',
    attrs: { level },
    content: [{ type: 'text', text }],
  }),
}
