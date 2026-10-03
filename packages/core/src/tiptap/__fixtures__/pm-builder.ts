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
  asset: (id: string, kind = 'image', attrs?: Record<string, unknown>) => ({
    type: 'asset',
    attrs: { id, kind, ...attrs },
  }),
  h: (level: number, text: string) => ({
    type: 'heading',
    attrs: { level },
    content: [{ type: 'text', text }],
  }),
}
