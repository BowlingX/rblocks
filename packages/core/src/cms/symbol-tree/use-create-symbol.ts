'use client'

import { useCallback } from 'react'

import { useMutation } from '@apollo/client/react'
import * as Y from 'yjs'

import { CreateSymbolMutation } from './operations.js'

function encodeUpdateBase64(update: Uint8Array): string {
  let binary = ''
  for (const byte of update) binary += String.fromCodePoint(byte)
  return btoa(binary)
}

interface CreateSymbolInput {
  symbolId: string
  symbolDoc: Y.Doc
  name: string
  slug: string
  parentId?: string | null
}

export function useCreateSymbol() {
  const [createSymbol] = useMutation(CreateSymbolMutation)
  return useCallback(
    async ({
      symbolId,
      symbolDoc,
      name,
      slug,
      parentId,
    }: CreateSymbolInput) => {
      const data = encodeUpdateBase64(Y.encodeStateAsUpdate(symbolDoc))
      await createSymbol({
        variables: {
          symbolId,
          data,
          name,
          slug,
          parentId: parentId ?? null,
        },
      })
    },
    [createSymbol],
  )
}
