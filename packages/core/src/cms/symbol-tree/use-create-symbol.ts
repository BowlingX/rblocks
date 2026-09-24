'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'
import * as Y from 'yjs'

import { encodeBlankDocBase64, encodeUpdateBase64 } from '#cms/encode-doc.js'
import { ROOT_SUBTREE_VARS } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'
import { CreateSymbolMutation } from './operations.js'
import { useNextOrderIndex } from './use-next-order-index.js'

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

export function useCreateSymbol() {
  const [createSymbol] = useMutation(CreateSymbolMutation)
  const nextOrderIndex = useNextOrderIndex()
  return useCallback(
    async ({
      name,
      slug,
      parentId,
      symbolDoc,
      symbolId = crypto.randomUUID(),
    }: CreateSymbolInput): Promise<CreateSymbolResult> => {
      const data = symbolDoc
        ? encodeUpdateBase64(Y.encodeStateAsUpdate(symbolDoc))
        : encodeBlankDocBase64()

      const result = await createSymbol({
        variables: {
          symbolId,
          data,
          name,
          slug,
          parentId: parentId ?? null,
          orderIndex: nextOrderIndex(parentId ?? null),
        },
        update(cache, { data: payload }) {
          const created = payload?.createSymbolWithDocument?.result
          if (!created) return
          cache.updateQuery(
            {
              query: symbolTreeDescriptor.operations.fetchSubtree,
              variables: ROOT_SUBTREE_VARS,
            },
            (prev) => {
              if (!prev) return prev
              const existing = symbolTreeDescriptor.readSubtreeRows(prev)
              if (existing === undefined) return prev
              const row = created as unknown as SymbolRow
              if (existing.some((r) => r.rowId === row.rowId)) return prev
              return symbolTreeDescriptor.writeSubtreeRows(prev, [
                ...existing,
                row,
              ])
            },
          )
        },
      })

      const row = result.data?.createSymbolWithDocument?.result as unknown as
        | { rowId?: string; documentId?: string; slug?: string }
        | null
        | undefined
      return {
        symbolTreeRowId: row?.rowId ?? symbolId,
        documentId: row?.documentId ?? symbolId,
        slug: row?.slug ?? slug,
      }
    },
    [createSymbol, nextOrderIndex],
  )
}
