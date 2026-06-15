import { useMemo } from 'react'

import { useQuery } from '@apollo/client/react'

import type { DocumentVariantFragment as DocumentVariantData } from '#gql/graphql.js'

import { type FragmentType, useFragment } from '#gql/fragment-masking.js'

import {
  DocumentVariantFragment,
  FetchDocumentVariantsQuery,
} from './operations.js'

export interface VariantsState {
  variants: DocumentVariantData[]
  /**
   * The variant matching `activeVariantId` if it belongs to the document,
   * else `null`.
   */
  activeVariant: DocumentVariantData | null
  loading: boolean
  loadFailed: boolean
}

type VariantRef = FragmentType<typeof DocumentVariantFragment>

export function useDocumentVariants(
  documentId: string | null,
  activeVariantId: string | null,
): VariantsState {
  const { data, loading, error } = useQuery(FetchDocumentVariantsQuery, {
    variables: { documentId: documentId ?? '' },
    skip: !documentId,
    fetchPolicy: 'cache-first',
  })

  const nodes = useMemo<VariantRef[]>(
    () => (data?.documentVariants?.nodes ?? []).filter(Boolean) as VariantRef[],
    [data],
  )
  const variants = useFragment(DocumentVariantFragment, nodes)

  return useMemo(() => {
    const byId = activeVariantId
      ? (variants.find((v) => v.rowId === activeVariantId) ?? null)
      : null
    return {
      variants,
      activeVariant: byId,
      loading,
      loadFailed: Boolean(error),
    }
  }, [variants, activeVariantId, loading, error])
}
