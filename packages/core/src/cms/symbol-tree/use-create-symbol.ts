'use client'

import { useCallback } from 'react'

import type { ApolloCache } from '@apollo/client'
import type * as Y from 'yjs'

import { useApolloClient } from '@apollo/client/react'

import type { CreateSymbolInput } from '#gql/graphql.js'

import { encodeSymbolContent } from '#cms/document.js'
import { appendSubtreeRow, createdNode, treeRowAccess } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'
import {
  CreateSymbolFromContentMutation,
  CreateSymbolMutation,
} from './operations.js'

type SymbolRow = NonNullable<
  ReturnType<typeof symbolTreeDescriptor.readSubtreeRows>
>[number]

const { readAddedRow } = treeRowAccess<SymbolRow>()

function appendCreated(
  cache: ApolloCache,
  { data }: { data?: Parameters<typeof readAddedRow>[0] },
) {
  const row = readAddedRow(data)
  if (row) appendSubtreeRow(cache, symbolTreeDescriptor, row)
}

export function useCreateSymbol() {
  const client = useApolloClient()
  return useCallback(
    async (input: CreateSymbolInput) => {
      const { data } = await client.mutate({
        mutation: CreateSymbolMutation,
        variables: { input },
        update: appendCreated,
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
          data: encodeSymbolContent(symbolDoc),
        },
        update: appendCreated,
      })
    },
    [client],
  )
}
