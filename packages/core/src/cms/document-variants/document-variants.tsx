'use client'

import { type ReactNode, useEffect } from 'react'

import { useQuery } from '@apollo/client/react'
import { noop } from 'es-toolkit'

import type {
  DocumentVariantChangedForDocumentSubscription as VariantChangedResult,
  FetchDocumentVariantsQuery as FetchDocumentVariantsQueryResult,
} from '#gql/graphql.js'

import { useOnSocketReconnect } from '#cms/apollo/socket-reconnected.js'
import {
  type FragmentType,
  useFragment as unmask,
} from '#gql/fragment-masking.js'

import {
  DocumentVariantChangedForDocumentSubscription,
  DocumentVariantFragment,
  FetchDocumentVariantsQuery,
} from './operations.js'

interface Props {
  documentId: string | null
  children: ReactNode
}

type VariantNodes = NonNullable<
  FetchDocumentVariantsQueryResult['documentVariants']
>['nodes']

type VariantChange = NonNullable<
  VariantChangedResult['documentVariantChangedForDocument']
>

const variantIdOf = (ref: FragmentType<typeof DocumentVariantFragment>) =>
  unmask(DocumentVariantFragment, ref).rowId

function withoutVariant(nodes: VariantNodes, deletedId?: string | null) {
  if (!deletedId) return null
  const next = nodes.filter((n) => n && variantIdOf(n) !== deletedId)
  return next.length === nodes.length ? null : next
}

function withVariant(nodes: VariantNodes, variant: VariantChange['variant']) {
  if (!variant) return null
  const variantId = variantIdOf(variant)
  const existingIdx = nodes.findIndex((n) => n && variantIdOf(n) === variantId)
  return existingIdx === -1
    ? [...nodes, variant]
    : nodes.with(existingIdx, variant)
}

function replaceNodes(
  prev: FetchDocumentVariantsQueryResult,
  nodes: VariantNodes | null,
) {
  if (!nodes) return prev
  return {
    ...prev,
    documentVariants: {
      __typename: 'DocumentVariantConnection' as const,
      ...prev.documentVariants,
      nodes,
    },
  } as FetchDocumentVariantsQueryResult
}

function applyVariantChange(
  prev: FetchDocumentVariantsQueryResult,
  change: VariantChange | null | undefined,
) {
  if (!change) return prev
  const nodes = prev.documentVariants?.nodes ?? []
  return replaceNodes(
    prev,
    change.event === 'delete'
      ? withoutVariant(nodes, change.id)
      : withVariant(nodes, change.variant),
  )
}

// Hosts the per-document variants subscription at a stable spot (above the
// editor panels), so variant changes keep flowing into the cache even when no
// variants panel/form is open. Consumers read the live cache through
// useDocumentVariants.
export function DocumentVariants({ documentId, children }: Props) {
  const { subscribeToMore, refetch } = useQuery(FetchDocumentVariantsQuery, {
    variables: { documentId: documentId ?? '' },
    skip: !documentId,
  })
  useOnSocketReconnect(() => {
    if (documentId) refetch().catch(noop)
  })

  useEffect(() => {
    if (!documentId) return
    return subscribeToMore({
      document: DocumentVariantChangedForDocumentSubscription,
      variables: { documentId },
      updateQuery: (prev, { subscriptionData }) =>
        applyVariantChange(
          prev as FetchDocumentVariantsQueryResult,
          subscriptionData.data?.documentVariantChangedForDocument,
        ),
    })
  }, [documentId, subscribeToMore])

  return children
}
