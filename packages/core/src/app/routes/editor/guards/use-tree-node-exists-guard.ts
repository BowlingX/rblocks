'use client'

import { useEffect } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import { useToast } from '#ui/toast'

import { type WorkspaceKind } from '../workspace-path.js'
import { messages } from './use-tree-node-exists-guard.lang.js'

const removedMessage: Record<WorkspaceKind, MessageDescriptor> = {
  document: messages.documentRemoved,
  symbol: messages.symbolRemoved,
  template: messages.templateRemoved,
}

/**
 * Redirects to the start with an info toast once the open workspace node is
 * gone: deleted live from its tree, a deep link to a removed node, or a reload
 * after its deletion.
 */
export function useTreeNodeExistsGuard(
  kind: WorkspaceKind | null,
  gone: boolean,
) {
  const navigate = useNavigate()
  const intl = useIntl()
  const toast = useToast()

  useEffect(() => {
    if (!gone) return
    if (kind) {
      toast.add({
        title: intl.formatMessage(removedMessage[kind]),
        type: 'info',
      })
    }
    navigate('/', { replace: true })
  }, [gone, kind, intl, toast, navigate])
}
