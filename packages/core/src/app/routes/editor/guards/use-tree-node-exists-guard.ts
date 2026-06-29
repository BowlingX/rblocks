'use client'

import { useCallback, useEffect } from 'react'

import { useSubscription } from '@apollo/client/react'
import { type MessageDescriptor, useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import type { DocumentTreeChangedSubscription as DocumentTreeChangedResult } from '#gql/graphql.js'

import { DocumentTreeChangedSubscription } from '#cms/document-tree'
import { SymbolTreeChangedSubscription } from '#cms/symbol-tree'
import { TemplateTreeChangedSubscription } from '#cms/template-tree'
import { useToast } from '#ui/toast'

import { type WorkspaceKind } from '../use-workspace-kind.js'
import { messages } from './use-tree-node-exists-guard.lang.js'

type TreeChangePayload = Pick<
  NonNullable<DocumentTreeChangedResult['documentTreeChanged']>,
  'event' | 'id'
>

const removedMessage: Record<WorkspaceKind, MessageDescriptor> = {
  document: messages.documentRemoved,
  symbol: messages.symbolRemoved,
  template: messages.templateRemoved,
}

function deletesNode(
  change: TreeChangePayload | null | undefined,
  treeRowId: string | null,
) {
  return change?.event === 'delete' && change.id === treeRowId
}

function useRemovedNodeRedirect(kind: WorkspaceKind | null) {
  const navigate = useNavigate()
  const intl = useIntl()
  const toast = useToast()

  return useCallback(() => {
    if (kind) {
      toast.add({
        title: intl.formatMessage(removedMessage[kind]),
        type: 'info',
      })
    }
    navigate('/', { replace: true })
  }, [kind, intl, toast, navigate])
}

/**
 * Redirects to the start (with an info toast) when the open workspace node
 * (document, symbol, or template) is deleted live from its tree panel.
 */
export function useTreeNodeExistsGuard(
  treeRowId: string | null,
  kind: WorkspaceKind | null,
) {
  const redirect = useRemovedNodeRedirect(kind)

  useSubscription(DocumentTreeChangedSubscription, {
    skip: kind !== 'document' || !treeRowId,
    onData({ data }) {
      if (deletesNode(data.data?.documentTreeChanged, treeRowId)) redirect()
    },
  })

  useSubscription(SymbolTreeChangedSubscription, {
    skip: kind !== 'symbol' || !treeRowId,
    onData({ data }) {
      if (deletesNode(data.data?.symbolTreeChanged, treeRowId)) redirect()
    },
  })

  useSubscription(TemplateTreeChangedSubscription, {
    skip: kind !== 'template' || !treeRowId,
    onData({ data }) {
      if (deletesNode(data.data?.templateTreeChanged, treeRowId)) redirect()
    },
  })
}

/**
 * Redirects to the start (with an info toast) when the open workspace target
 * does not exist — a deep-link to a removed node, or a post-deletion reload,
 * where the resolved document id settles to null.
 */
export function useWorkspaceNotFoundGuard(
  treeRowId: string | null,
  kind: WorkspaceKind | null,
  documentId: string | null,
  loading: boolean,
) {
  const redirect = useRemovedNodeRedirect(kind)
  const targetMissing =
    Boolean(treeRowId) && Boolean(kind) && !loading && documentId === null

  useEffect(() => {
    if (targetMissing) redirect()
  }, [targetMissing, redirect])
}
