'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'
import { useNavigate, useParams } from 'react-router'

import { useSymbolStackFallback } from '#cms/symbol-tree'
import { useToast } from '#ui/toast'

import { messages } from './use-symbol-stack-sync.lang.js'
import { type WorkspaceKind, workspaceBasePath } from './use-workspace-kind.js'

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu

function parseSymbolStack(splat: string | undefined): string[] {
  if (!splat) return []
  return splat
    .split('/')
    .map((segment) => segment.trim())
    .filter((segment) => UUID_RE.test(segment))
}

/**
 * Reads the symbol stack from the URL splat (`/<kind>/:treeRowId/*`) and
 * returns a setter that navigates to the new URL when the stack changes.
 */
export function useSymbolStackSync(treeRowId: string, kind: WorkspaceKind) {
  const params = useParams()
  const navigate = useNavigate()
  const intl = useIntl()
  const toast = useToast()
  const splat = params['*']

  const symbolStack = useMemo(() => parseSymbolStack(splat), [splat])

  const setSymbolStack = useCallback(
    (next: string[]) => {
      const base = workspaceBasePath(kind, treeRowId)
      navigate(next.length === 0 ? base : `${base}/${next.join('/')}`)
    },
    [treeRowId, kind, navigate],
  )

  const fallbackToBase = useCallback(() => {
    toast.add({
      title: intl.formatMessage(messages.symbolRemoved),
      type: 'info',
    })
    setSymbolStack([])
  }, [toast, intl, setSymbolStack])
  useSymbolStackFallback(symbolStack, fallbackToBase)

  return { symbolStack, setSymbolStack, fallbackToBase }
}
