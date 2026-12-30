import type { ProseMirrorJSON } from '#schema'

const paragraph = (text: string) => ({
  type: 'paragraph',
  content: text ? [{ type: 'text', text }] : [],
})

const row = (type: 'tableHeader' | 'tableCell', texts: readonly string[]) => ({
  type: 'tableRow',
  content: texts.map((text) => ({ type, content: [paragraph(text)] })),
})

export const pm = {
  doc: (...content: ProseMirrorJSON[]) => ({
    type: 'doc',
    content,
  }),
  p: paragraph,
  /** With its first row as the header. */
  table: (header: readonly string[], ...rows: readonly string[][]) => ({
    type: 'table',
    content: [
      row('tableHeader', header),
      ...rows.map((texts) => row('tableCell', texts)),
    ],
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
