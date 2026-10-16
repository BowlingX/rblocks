'use client'

import { useEffect, useEffectEvent, useMemo, useRef } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { SymbolTreeRowFragment } from '#gql/graphql.js'

import { ROOT_SUBTREE_VARS, useTreeRows } from '#cms/tree-core'

import { symbolTreeDescriptor } from './descriptor.js'

function collectSymbolIds(rows: SymbolTreeRowFragment[]) {
  const ids = new Set<string>()
  for (const node of rows) {
    if ('documentId' in node && node.documentId) ids.add(node.documentId)
  }
  return ids
}

/**
 * Validates if a symbol does actually not exist (or was just created and not synced yet)
 */
export function useSymbolStackFallback(
  symbolStack: string[],
  onMissing: () => void,
) {
  const client = useApolloClient()
  const { rows, refetch } = useTreeRows(
    symbolTreeDescriptor,
    'cache-only',
    symbolStack.length === 0,
  )

  const existing = useMemo(() => rows && collectSymbolIds(rows), [rows])
  const reportMissing = useEffectEvent(onMissing)

  const verificationRef = useRef<{ key: string } | null>(null)

  useEffect(
    () => () => {
      verificationRef.current = null
    },
    [],
  )

  useEffect(() => {
    if (!existing || !symbolStack.some((id) => !existing.has(id))) {
      verificationRef.current = null
      return
    }
    const key = symbolStack.join('/')
    if (verificationRef.current?.key === key) return
    const verification = { key }
    verificationRef.current = verification
    const verify = async () => {
      try {
        await refetch()
        if (verificationRef.current !== verification) return
        const fresh = symbolTreeDescriptor.readSubtreeRows(
          client.readQuery({
            query: symbolTreeDescriptor.operations.fetchSubtree,
            variables: ROOT_SUBTREE_VARS,
          }),
        )
        if (!fresh) {
          verificationRef.current = null
          return
        }
        const freshIds = collectSymbolIds(fresh)
        if (symbolStack.some((id) => !freshIds.has(id))) {
          reportMissing()
        }
      } catch {
        if (verificationRef.current === verification) {
          verificationRef.current = null
        }
      }
    }
    void verify()
  }, [symbolStack, existing, refetch, client])
}
