'use client'

import { type ReactNode, useEffect } from 'react'

import { useQuery } from '@apollo/client/react'

import type { FetchDocumentVariantsQuery as FetchDocumentVariantsQueryResult } from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'

import {
  DocumentVariantChangedForDocumentSubscription,
  DocumentVariantFragment,
  FetchDocumentVariantsQuery,
} from './operations.js'

interface Props {
  documentId: string | null
  children: ReactNode
}

// Hosts the per-document variants subscription at a stable spot (above the
// editor panels), so variant changes keep flowing into the cache even when no
// variants panel/form is open. Consumers read the live cache through
// useDocumentVariants.
export function DocumentVariants({ documentId, children }: Props) {
  const { subscribeToMore } = useQuery(FetchDocumentVariantsQuery, {
    variables: { documentId: documentId ?? '' },
    skip: !documentId,
  })

  useEffect(() => {
    if (!documentId) return
    return subscribeToMore({
      document: DocumentVariantChangedForDocumentSubscription,
      variables: { documentId },
      updateQuery: (prevInput, { subscriptionData }) => {
        const prev = prevInput as FetchDocumentVariantsQueryResult
        const payload = subscriptionData.data?.documentVariantChangedForDocument
        if (!payload) return prev
        const nodes = prev.documentVariants?.nodes ?? []

        const withNodes = (next: typeof nodes) =>
          ({
            ...prev,
            documentVariants: {
              __typename: 'DocumentVariantConnection' as const,
              ...prev.documentVariants,
              nodes: next,
            },
          }) as FetchDocumentVariantsQueryResult

        if (payload.event === 'delete') {
          const deletedId = payload.id
          if (!deletedId) return prev
          const next = nodes.filter(
            (n) =>
              // oxlint-disable-next-line react-hooks/rules-of-hooks
              n && useFragment(DocumentVariantFragment, n).rowId !== deletedId,
          )
          return next.length === nodes.length ? prev : withNodes(next)
        }

        const variantRef = payload.variant
        if (!variantRef) return prev
        // oxlint-disable-next-line react-hooks/rules-of-hooks
        const variantId = useFragment(DocumentVariantFragment, variantRef).rowId
        const existingIdx = nodes.findIndex(
          (n) =>
            // oxlint-disable-next-line react-hooks/rules-of-hooks
            n && useFragment(DocumentVariantFragment, n).rowId === variantId,
        )
        if (existingIdx === -1) return withNodes([...nodes, variantRef])
        const next = [...nodes]
        next[existingIdx] = variantRef
        return withNodes(next)
      },
    })
  }, [documentId, subscribeToMore])

  return children
}
