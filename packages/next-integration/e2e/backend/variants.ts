import type {
  BackendContext,
  FetchDocumentVariantsQuery,
  FetchDraftPageBySlugQueryVariables,
  FetchPublishedPageBySlugQuery,
} from './operations'

import {
  baselineVariantId,
  documentId,
  nextDocumentId,
  nextVariantId,
  summerVariantId,
  variantId,
} from './constants'
import { backendQuery } from './graphql'

type Variant = NonNullable<
  NonNullable<FetchDocumentVariantsQuery['documentVariants']>['nodes'][number]
>

function variantsFor(id = documentId): Variant[] {
  const items: [string, string][] =
    id === nextDocumentId
      ? [[nextVariantId, 'Next baseline']]
      : [
          [variantId, 'Early booking 2026'],
          [baselineVariantId, 'Baseline'],
          [summerVariantId, 'Summer'],
        ]
  return items.map(([rowId, displayName], i) => ({
    __typename: 'DocumentVariant',
    rowId,
    documentId: id,
    displayName,
    orderIndex: String(i),
    startAt: null,
    endAt: null,
    status: 'published',
  }))
}

export function variantsHandler(fixture: BackendContext) {
  return backendQuery(
    fixture,
    'FetchDocumentVariants',
    true,
    ({ documentId: id }) => ({
      documentVariants: {
        __typename: 'DocumentVariantConnection',
        nodes: variantsFor(id),
      },
    }),
  )
}

export function selectVariant(variables: FetchDraftPageBySlugQueryVariables) {
  const id =
    variables.slugPath === '/preview-next' ? nextDocumentId : documentId
  const variants = variantsFor(id)
  const pin = variants.find(({ rowId }) =>
    variables.context?.variants?.includes(rowId),
  )
  const selected =
    pin ??
    variants.find(({ rowId }) => rowId === baselineVariantId) ??
    variants[0]!
  return { selected, pin, variants }
}

export function variantDocument(
  selected: Variant,
  mode: string,
): NonNullable<
  NonNullable<FetchPublishedPageBySlugQuery['resolvePublishedPage']>['document']
> {
  return {
    __typename: 'Document',
    resolvedVariant: {
      __typename: 'DocumentVariant',
      rowId: selected.rowId,
      documentId: selected.documentId,
      displayName: selected.displayName,
      startAt: null,
      endAt: null,
      metadata: {
        type: 'page',
        fields: {
          title: `${mode} metadata`,
          description: '',
          ogImageUrl: null,
          noIndex: false,
        },
      },
    },
  }
}
