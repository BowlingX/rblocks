import { use, useEffect } from 'react'

import { useApolloClient } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { SocketReconnectedContext } from '#cms/apollo/socket-reconnected.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

import { treeChangeBatch } from './tree-change-batch.js'

/** Keeps the cached whole-tree query in sync with tree-change events, refetching it after a socket reconnect since events in the gap are lost. */
export function useTreeChangeSubscription<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(descriptor: TreeDescriptor<TOps, TRow, TNode>) {
  const client = useApolloClient()
  const onSocketReconnected = use(SocketReconnectedContext)
  useEffect(() => {
    const batch = treeChangeBatch(descriptor, client)
    const subscription = client
      .subscribe({ query: descriptor.operations.subscription })
      .subscribe({ next: ({ data }) => batch.enqueue(data) })
    const stopListening = onSocketReconnected(batch.refresh)
    return () => {
      subscription.unsubscribe()
      stopListening()
      batch.cancel()
    }
  }, [client, descriptor, onSocketReconnected])
}
