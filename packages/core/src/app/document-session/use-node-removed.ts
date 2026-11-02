'use client'

import { useCallback, useState } from 'react'

import type { ApolloClient } from '@apollo/client'
import type { DocumentNode } from 'graphql'

import { useApolloClient, useSubscription } from '@apollo/client/react'
import { noop } from 'es-toolkit'

import { useOnSocketReconnect } from '#cms/apollo/socket-reconnected.js'
import {
  DocumentTreeChangedSubscription,
  FetchDocumentTreeNodeQuery,
  FetchSubtreeQuery,
} from '#cms/document-tree/operations.js'
import {
  FetchSymbolSubtreeQuery,
  FetchSymbolTreeNodeQuery,
  SymbolTreeChangedSubscription,
} from '#cms/symbol-tree/operations.js'
import {
  FetchTemplateSubtreeQuery,
  FetchTemplateTreeNodeQuery,
  TemplateTreeChangedSubscription,
} from '#cms/template-tree/operations.js'
import { ROOT_SUBTREE_VARS } from '#cms/tree-core/root-subtree-vars.js'

import type { WorkspaceKind } from './document-target.js'

interface TreeChange {
  event: string
  id?: string | null
}

interface TreeRow {
  rowId: string
  parentId?: string | null
}

interface SubtreeData {
  subtree?: { nodes: readonly (TreeRow | null)[] } | null
}

const nodeQueries: Record<WorkspaceKind, DocumentNode> = {
  document: FetchDocumentTreeNodeQuery,
  symbol: FetchSymbolTreeNodeQuery,
  template: FetchTemplateTreeNodeQuery,
}

const subtreeQueries: Record<WorkspaceKind, DocumentNode> = {
  document: FetchSubtreeQuery,
  symbol: FetchSymbolSubtreeQuery,
  template: FetchTemplateSubtreeQuery,
}

function isInDeletedBranch(
  rows: readonly TreeRow[],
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

function cachedTreeRows(client: ApolloClient, kind: WorkspaceKind) {
  const data = client.cache.readQuery<SubtreeData>({
    query: subtreeQueries[kind],
    variables: ROOT_SUBTREE_VARS,
  })
  return data?.subtree?.nodes.filter((row) => row != null)
}

/** A `delete` names only the top of the deleted branch, so an ancestor of the node counts too; an optimistic delete may already have dropped the node from the cache. Without a cached tree the node refetches, which settles it as missing. */
function useDeletesNode(kind: WorkspaceKind | null, treeRowId: string | null) {
  const client = useApolloClient()
  useOnSocketReconnect(() => {
    if (kind && treeRowId) refetchNode(client, kind)
  })
  return useCallback(
    (change: TreeChange | null | undefined) => {
      if (change?.event !== 'delete' || !change.id || !kind || !treeRowId) {
        return false
      }
      if (change.id === treeRowId) return true
      const rows = cachedTreeRows(client, kind)
      if (rows) return isInDeletedBranch(rows, treeRowId, change.id)
      refetchNode(client, kind)
      return false
    },
    [client, kind, treeRowId],
  )
}

/**
 * True once the node is deleted live from its tree, itself or with an
 * ancestor. Refetches the node after a reconnect, since the deletes of the gap
 * never arrive.
 */
export function useNodeRemoved(
  treeRowId: string | null,
  kind: WorkspaceKind | null,
) {
  const nodeKey = treeRowId && kind ? `${kind}:${treeRowId}` : null
  const [removedKey, setRemovedKey] = useState<string | null>(null)
  const deletesNode = useDeletesNode(kind, treeRowId)
  const onChange = (change: TreeChange | null | undefined) => {
    if (deletesNode(change)) setRemovedKey(nodeKey)
  }

  useSubscription(DocumentTreeChangedSubscription, {
    skip: kind !== 'document' || !treeRowId,
    ignoreResults: true,
    onData: ({ data }) => onChange(data.data?.documentTreeChanged),
  })
  useSubscription(SymbolTreeChangedSubscription, {
    skip: kind !== 'symbol' || !treeRowId,
    ignoreResults: true,
    onData: ({ data }) => onChange(data.data?.symbolTreeChanged),
  })
  useSubscription(TemplateTreeChangedSubscription, {
    skip: kind !== 'template' || !treeRowId,
    ignoreResults: true,
    onData: ({ data }) => onChange(data.data?.templateTreeChanged),
  })

  return nodeKey !== null && removedKey === nodeKey
}
