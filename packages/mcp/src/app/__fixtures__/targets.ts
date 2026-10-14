import type {
  RenderComponentTarget,
  RenderDocumentTarget,
} from '#tools/render/target.js'

export function componentTarget(
  overrides: Partial<RenderComponentTarget> = {},
): RenderComponentTarget {
  return {
    kind: 'component',
    name: 'Banner',
    snapshot: {
      kind: 'component',
      type: 'banner',
      props: { text: 'Preview banner' },
    },
    ...overrides,
  }
}

export function documentTarget(
  overrides: Partial<RenderDocumentTarget> = {},
): RenderDocumentTarget {
  return {
    kind: 'document',
    name: 'About',
    editorUrl: 'https://app.example.com/editor#/documents/r1/preview?v=v1',
    snapshot: {
      kind: 'document',
      documentId: 'd1',
      context: { at: null, variants: ['v1'] },
      published: false,
      publishedSymbols: false,
    },
    origin: { rowId: 'r1', tree: 'page', source: 'draft', at: null },
    ...overrides,
  }
}
