'use client'

import { useCallback } from 'react'

import { useApolloClient } from '@apollo/client/react'
import * as Y from 'yjs'

import { encodeBlankDocBase64, encodeUpdateBase64 } from '#cms/encode-doc.js'
import { appendSubtreeRow } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'
import { CreateSymbolMutation } from './operations.js'

interface CreateSymbolInput {
  name: string
  slug: string
  parentId?: string | null
  /** Pre-built symbol content. Omit to create an empty symbol. */
  symbolDoc?: Y.Doc
  /** Explicit symbol id. Defaults to a fresh UUID. */
  symbolId?: string
}

interface CreateSymbolResult {
  symbolTreeRowId: string
  documentId: string
  slug: string
}

type SymbolRow = NonNullable<
  ReturnType<typeof symbolTreeDescriptor.readSubtreeRows>
>[number]

type CreatedSymbolRow =
  | { rowId?: string; documentId?: string; slug?: string }
  | null
  | undefined

function encodeSymbolDoc(symbolDoc: Y.Doc | undefined) {
  return symbolDoc
    ? encodeUpdateBase64(Y.encodeStateAsUpdate(symbolDoc))
    : encodeBlankDocBase64()
}

function toCreateSymbolResult(
  row: CreatedSymbolRow,
  symbolId: string,
  slug: string,
): CreateSymbolResult {
  return {
    symbolTreeRowId: row?.rowId ?? symbolId,
    documentId: row?.documentId ?? symbolId,
    slug: row?.slug ?? slug,
  }
}

export function useCreateSymbol() {
  const client = useApolloClient()
  return useCallback(
    async ({
      name,
      slug,
      parentId = null,
      symbolDoc,
      symbolId = crypto.randomUUID(),
    }: CreateSymbolInput): Promise<CreateSymbolResult> => {
      const result = await client.mutate({
        mutation: CreateSymbolMutation,
        variables: {
          symbolId,
          data: encodeSymbolDoc(symbolDoc),
          name,
          slug,
          parentId,
        },
        update(cache, { data: payload }) {
          const created = payload?.createSymbolWithDocument?.result
          if (!created) return
          const row = created as unknown as SymbolRow
          appendSubtreeRow(cache, symbolTreeDescriptor, row)
        },
      })

      return toCreateSymbolResult(
        result.data?.createSymbolWithDocument
          ?.result as unknown as CreatedSymbolRow,
        symbolId,
        slug,
      )
    },
    [client],
  )
}
