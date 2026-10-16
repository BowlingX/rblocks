'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'
import { useNavigate, useParams } from 'react-router'

import { type IsSymbolTrashed, useSymbolStackFallback } from '#cms/symbol-tree'
import { useToast } from '#ui/toast'

import { messages } from './use-symbol-stack-sync.lang.js'
import { type WorkspaceTarget, workspaceBasePath } from './workspace-path.js'
import { parseWorkspaceSplat } from './workspace-splat.js'

/**
 * Reads the symbol stack from the URL splat (`/<kind>/:treeRowId/*`) and
 * returns a setter that navigates to the new URL when the stack changes.
 */
export function useSymbolStackSync(
  target: WorkspaceTarget | null,
  isSymbolTrashed: IsSymbolTrashed | undefined,
) {
  const params = useParams()
  const navigate = useNavigate()
  const intl = useIntl()
  const toast = useToast()
  const splat = target ? params['*'] : undefined
  const base = target ? workspaceBasePath(target.kind, target.treeRowId) : null

  const symbolStack = useMemo(() => parseWorkspaceSplat(splat).stack, [splat])

  const setSymbolStack = useCallback(
    (next: string[]) => {
      if (!base) return
      navigate(next.length === 0 ? base : `${base}/${next.join('/')}`)
    },
    [base, navigate],
  )

  const fallbackToBase = useCallback(() => {
    toast.add({
      title: intl.formatMessage(messages.symbolRemoved),
      type: 'info',
    })
    setSymbolStack([])
  }, [toast, intl, setSymbolStack])
  useSymbolStackFallback(symbolStack, isSymbolTrashed, fallbackToBase)

  return { symbolStack, setSymbolStack }
}
