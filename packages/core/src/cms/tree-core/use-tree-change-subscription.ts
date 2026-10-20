import { use, useEffect } from 'react'

import type { ApolloClient } from '@apollo/client'

import { useApolloClient } from '@apollo/client/react'

import type { TreeNode } from '#ui/tree/tree-data-source.js'

import { SocketReconnectedContext } from '#cms/apollo/socket-reconnected.js'

import type { TreeDescriptor, TreeOperations, TreeRowLike } from './types.js'

import { treeChangeBatch } from './tree-change-batch.js'

/** How long a tree stays subscribed after its last holder unmounts, so a remount neither resubscribes nor refetches. */
const LIVE_TREE_LINGER_MS = 10_000

interface LiveTree {
  hold: () => void
  release: () => void
  /** A holder's tree is in cache: refetch it once, as its first fetch may predate the subscription. */
  ready: () => void
}

const liveTrees = new WeakMap<ApolloClient, Map<object, LiveTree>>()

function startLiveTree<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(
  descriptor: TreeDescriptor<TOps, TRow, TNode>,
  client: ApolloClient,
  onSocketReconnected: (listener: () => void) => () => void,
  stop: () => void,
): LiveTree {
  const batch = treeChangeBatch(descriptor, client)
  const subscription = client
    .subscribe({ query: descriptor.operations.subscription })
    .subscribe({ next: ({ data }) => batch.enqueue(data) })
  const stopListening = onSocketReconnected(batch.refresh)
  let holders = 0
  let synced = false
  let linger: ReturnType<typeof setTimeout> | undefined

  return {
    hold() {
      clearTimeout(linger)
      holders += 1
    },
    release() {
      holders -= 1
      if (holders > 0) return
      linger = setTimeout(() => {
        stop()
        subscription.unsubscribe()
        stopListening()
        batch.cancel()
      }, LIVE_TREE_LINGER_MS)
    },
    ready() {
      if (synced) return
      synced = true
      batch.refresh()
    },
  }
}

/**
 * Keeps the cached whole-tree query in sync with tree-change events while any holder is mounted,
 * sharing one subscription per tree. `ready` tells it the holder's tree is in cache, which is then
 * refetched once: changes between that fetch and the subscription are never delivered. A socket
 * reconnect refetches it too, since events in the gap are lost.
 */
export function useTreeChangeSubscription<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(descriptor: TreeDescriptor<TOps, TRow, TNode>, ready: boolean) {
  const client = useApolloClient()
  const onSocketReconnected = use(SocketReconnectedContext)
  useEffect(() => {
    let trees = liveTrees.get(client)
    if (!trees) {
      trees = new Map()
      liveTrees.set(client, trees)
    }
    let live = trees.get(descriptor)
    if (!live) {
      live = startLiveTree(descriptor, client, onSocketReconnected, () =>
        trees.delete(descriptor),
      )
      trees.set(descriptor, live)
    }
    live.hold()
    if (ready) live.ready()
    return () => live.release()
  }, [client, descriptor, onSocketReconnected, ready])
}
