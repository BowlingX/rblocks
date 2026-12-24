'use client'

import { useCallback } from 'react'

import type { ApolloCache } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'
import * as Y from 'yjs'

import type { CreateSymbolInput } from '#gql/graphql.js'

import { encodeUpdateBase64 } from '#cms/encode-doc.js'
import { appendSubtreeRow, createdNode } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'
import {
  CreateSymbolFromContentMutation,
  CreateSymbolMutation,
} from './operations.js'

type SymbolRow = NonNullable<
  ReturnType<typeof symbolTreeDescriptor.readSubtreeRows>
>[number]

function appendCreated(
  cache: ApolloCache,
  payload: { result?: unknown } | null | undefined,
) {
  if (!payload?.result) return
  appendSubtreeRow(cache, symbolTreeDescriptor, payload.result as SymbolRow)
}

/** Creates an empty symbol. */
export function useCreateSymbol() {
  const client = useApolloClient()
  return useCallback(
    async (input: CreateSymbolInput) => {
      const { data } = await client.mutate({
        mutation: CreateSymbolMutation,
        variables: { input },
        update: (cache, { data: payload }) =>
          appendCreated(cache, payload?.created),
      })
      return createdNode(data?.created)
    },
    [client],
  )
}

interface SymbolContent {
  symbolId: string
  symbolDoc: Y.Doc
  name: string
  slug: string
}

/** Creates a symbol at the root from prepared content, such as a node taken out of a page. */
export function useCreateSymbolFromContent() {
  const client = useApolloClient()
  return useCallback(
    async ({ symbolDoc, ...symbol }: SymbolContent) => {
      await client.mutate({
        mutation: CreateSymbolFromContentMutation,
        variables: {
          ...symbol,
          data: encodeUpdateBase64(Y.encodeStateAsUpdate(symbolDoc)),
        },
        update: (cache, { data: payload }) =>
          appendCreated(cache, payload?.created),
      })
    },
    [client],
  )
}
