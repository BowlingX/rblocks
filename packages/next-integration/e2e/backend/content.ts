import type { DocumentVariantContextInput } from '../../../core/src/cms/static/__mocks__/msw'

export const richtext = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
})
export const node = (id: string, type: string, props: object) => ({
  id,
  type,
  props: { paddingTop: 16, paddingBottom: 16, ...props },
  children: [],
})
export const textNode = (id: string, text: string) =>
  node(id, 'textBlock', { body: richtext(text) })

export function previewMode(
  draft: boolean,
  context?: DocumentVariantContextInput | null,
) {
  if (!draft) return 'Live'
  if (context?.at) return 'Scheduled draft'
  return context?.variants?.length ? 'Pinned draft' : 'Draft'
}
