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

function deletesBranchOf(
  client: ApolloClient,
  kind: WorkspaceKind,
  treeRowId: string,
  deletedId: string,
) {
  if (deletedId === treeRowId) return true
  const rows = cachedTreeRows(client, kind)
  if (rows) return isInDeletedBranch(rows, treeRowId, deletedId)
  refetchNode(client, kind)
  return false
}

type Removal = 'removed' | 'found' | null

function removalBy(
  client: ApolloClient,
  kind: WorkspaceKind,
  treeRowId: string,
  { event, id }: { event: string; id: string },
): Removal {
  if (event !== 'delete') return id === treeRowId ? 'found' : null
  return deletesBranchOf(client, kind, treeRowId, id) ? 'removed' : null
}

/** A `delete` names only the top of the deleted branch, so an ancestor of the node counts too; an optimistic delete may already have dropped the node from the cache. Without a cached tree the node refetches, which settles it as missing. Any other change naming the node finds it again, e.g. once restored. */
function useRemovalOf(kind: WorkspaceKind | null, treeRowId: string | null) {
  const client = useApolloClient()
  useOnSocketReconnect(() => {
    if (kind && treeRowId) refetchNode(client, kind)
  })
  return useCallback(
    (change: TreeChange | null | undefined): Removal => {
      const id = change?.id
      if (!id || !kind || !treeRowId) return null
      return removalBy(client, kind, treeRowId, { event: change.event, id })
    },
    [client, kind, treeRowId],
  )
}

/**
 * True once the node is deleted live from its tree, itself or with an
 * ancestor, until another node is asked for or a change shows the node again.
 * Refetches the node after a reconnect, since the deletes of the gap never
 * arrive.
 */
export function useNodeRemoved(
  treeRowId: string | null,
  kind: WorkspaceKind | null,
) {
  const nodeKey = treeRowId && kind ? `${kind}:${treeRowId}` : null
  const [removal, setRemoval] = useState({ nodeKey, removed: false })
  if (removal.nodeKey !== nodeKey) setRemoval({ nodeKey, removed: false })
  const removalOf = useRemovalOf(kind, treeRowId)
  const onChange = (change: TreeChange | null | undefined) => {
    const next = removalOf(change)
    if (next) setRemoval({ nodeKey, removed: next === 'removed' })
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

  return removal.nodeKey === nodeKey && removal.removed
}
