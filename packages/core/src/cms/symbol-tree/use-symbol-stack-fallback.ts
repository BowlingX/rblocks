'use client'

import { useEffect, useEffectEvent, useRef } from 'react'

import { useApolloClient } from '@apollo/client/react'

import { ROOT_SUBTREE_VARS } from '#cms/tree-core'

import type { IsSymbolTrashed } from './symbol-trash-context.js'

import { symbolTreeDescriptor } from './descriptor.js'
import { collectSymbolIds } from './use-is-symbol-trashed.js'

/**
 * Validates if a symbol does actually not exist (or was just created and not synced yet)
 */
export function useSymbolStackFallback(
  symbolStack: string[],
  isSymbolTrashed: IsSymbolTrashed | undefined,
  onMissing: () => void,
) {
  const client = useApolloClient()
  const reportMissing = useEffectEvent(onMissing)

  const verificationRef = useRef<{ key: string } | null>(null)

  useEffect(
    () => () => {
      verificationRef.current = null
    },
    [],
  )

  useEffect(() => {
    if (!isSymbolTrashed || !symbolStack.some((id) => isSymbolTrashed(id))) {
      verificationRef.current = null
      return
    }
    const key = symbolStack.join('/')
    if (verificationRef.current?.key === key) return
    const verification = { key }
    verificationRef.current = verification
    const verify = async () => {
      try {
        await client.query({
          query: symbolTreeDescriptor.operations.fetchSubtree,
          variables: ROOT_SUBTREE_VARS,
          fetchPolicy: 'network-only',
        })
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
  }, [symbolStack, isSymbolTrashed, client])
}
