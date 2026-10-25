'use client'

import { useCallback, useEffect } from 'react'

import type { ApolloClient } from '@apollo/client'
import type { DocumentNode } from 'graphql'

import { useApolloClient, useSubscription } from '@apollo/client/react'
import { noop } from 'es-toolkit'
import { type MessageDescriptor, useIntl } from 'react-intl'
import { useNavigate } from 'react-router'

import type { DocumentTreeChangedSubscription as DocumentTreeChangedResult } from '#gql/graphql.js'

import { useOnSocketReconnect } from '#cms/apollo/socket-reconnected.js'
import {
  DocumentTreeChangedSubscription,
  FetchDocumentTreeNodeQuery,
  documentTreeDescriptor,
} from '#cms/document-tree'
import {
  FetchSymbolTreeNodeQuery,
  SymbolTreeChangedSubscription,
  symbolTreeDescriptor,
} from '#cms/symbol-tree'
import {
  FetchTemplateTreeNodeQuery,
  TemplateTreeChangedSubscription,
  templateTreeDescriptor,
} from '#cms/template-tree'
import { ROOT_SUBTREE_VARS, type SubtreeSource } from '#cms/tree-core'
import { useToast } from '#ui/toast'

import { type WorkspaceKind } from '../workspace-path.js'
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

const descriptors: Record<WorkspaceKind, SubtreeSource> = {
  document: documentTreeDescriptor,
  symbol: symbolTreeDescriptor,
  template: templateTreeDescriptor,
}

const nodeQueries: Record<WorkspaceKind, DocumentNode> = {
  document: FetchDocumentTreeNodeQuery,
  symbol: FetchSymbolTreeNodeQuery,
  template: FetchTemplateTreeNodeQuery,
}

function isInDeletedBranch(
  rows: readonly { rowId: string; parentId?: string | null }[],
  nodeId: string,
  deletedId: string,
) {
  const parentOf = new Map(rows.map((row) => [row.rowId, row.parentId]))
  if (!parentOf.has(nodeId)) return true
  for (let id: string | null | undefined = nodeId; id; id = parentOf.get(id)) {
    if (id === deletedId) return true
  }
  return false
}

function refetchNode(client: ApolloClient, kind: WorkspaceKind) {
  client.refetchQueries({ include: [nodeQueries[kind]] }).catch(noop)
}

/** A `delete` names only the top of the deleted branch, so an ancestor of the open node counts too; an optimistic delete may already have dropped the open node from the cache. Without a cached tree the open node refetches, so the not-found guard settles it. */
function useDeletesOpenNode(
  kind: WorkspaceKind | null,
  treeRowId: string | null,
) {
  const client = useApolloClient()
  useOnSocketReconnect(() => {
    if (kind && treeRowId) refetchNode(client, kind)
  })
  return useCallback(
    (change: TreeChangePayload | null | undefined) => {
      if (change?.event !== 'delete' || !change.id || !kind || !treeRowId) {
        return false
      }
      if (change.id === treeRowId) return true
      const descriptor = descriptors[kind]
      const rows = descriptor.readSubtreeRows(
        client.cache.readQuery({
          query: descriptor.operations.fetchSubtree,
          variables: ROOT_SUBTREE_VARS,
        }),
      )
      if (rows) return isInDeletedBranch(rows, treeRowId, change.id)
      refetchNode(client, kind)
      return false
    },
    [client, kind, treeRowId],
  )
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
  const deletesNode = useDeletesOpenNode(kind, treeRowId)

  useSubscription(DocumentTreeChangedSubscription, {
    skip: kind !== 'document' || !treeRowId,
    ignoreResults: true,
    onData({ data }) {
      if (deletesNode(data.data?.documentTreeChanged)) redirect()
    },
  })

  useSubscription(SymbolTreeChangedSubscription, {
    skip: kind !== 'symbol' || !treeRowId,
    ignoreResults: true,
    onData({ data }) {
      if (deletesNode(data.data?.symbolTreeChanged)) redirect()
    },
  })

  useSubscription(TemplateTreeChangedSubscription, {
    skip: kind !== 'template' || !treeRowId,
    ignoreResults: true,
    onData({ data }) {
      if (deletesNode(data.data?.templateTreeChanged)) redirect()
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
