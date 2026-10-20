import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  changedData,
  createHarness,
  flush,
  loaded,
  seed,
  subtreeMock,
  symbolRow,
} from '#cms/symbol-tree/__tests__/apollo-harness.jsx'
import { symbolTreeDescriptor } from '#cms/symbol-tree/descriptor.js'
import { FetchSymbolSubtreeQuery } from '#cms/symbol-tree/operations.js'

import { useTreeChangeSubscription } from './use-tree-change-subscription.js'
import { useTreeRows } from './use-tree-rows.js'

const rowA = symbolRow({ rowId: 'row-a', documentId: 'doc-a', name: 'Alpha' })
const rowB = symbolRow({
  rowId: 'row-b',
  documentId: 'doc-b',
  name: 'Beta',
  orderIndex: 'a1',
})

/** Resolves once the tree has loaded and its first resync has landed. */
async function renderSubscribedTree(
  rows = [rowA],
  refetches: ReturnType<typeof subtreeMock>[] = [],
) {
  const harness = createHarness([
    subtreeMock(rows),
    subtreeMock(rows),
    ...refetches,
  ])
  const view = renderHook(
    () => {
      const { rows, allNodes } = useTreeRows(symbolTreeDescriptor)
      useTreeChangeSubscription(symbolTreeDescriptor, rows !== undefined)
      return allNodes
    },
    { wrapper: harness.wrapper },
  )
  await loaded(harness)
  return { ...harness, ...view }
}

function renderCachedTree(harness: ReturnType<typeof createHarness>) {
  return renderHook(
    () => {
      const { rows, allNodes } = useTreeRows(
        symbolTreeDescriptor,
        'cache-first',
      )
      useTreeChangeSubscription(symbolTreeDescriptor, rows !== undefined)
      return allNodes.map((node) => node.rowId)
    },
    { wrapper: harness.wrapper },
  )
}

function simulate(
  subscriptionLink: ReturnType<typeof createHarness>['subscriptionLink'],
  data: ReturnType<typeof changedData>,
) {
  act(() => {
    subscriptionLink.simulateResult({ result: { data } })
  })
}

describe('useTreeChangeSubscription', () => {
  it('appends a created row once, ignoring duplicate create events', async () => {
    const { result, subscriptionLink } = await renderSubscribedTree()
    await waitFor(() => expect(result.current).toHaveLength(1))

    simulate(subscriptionLink, changedData('create', rowB))
    await waitFor(() =>
      expect(result.current.map((n) => n.rowId)).toEqual(['row-a', 'row-b']),
    )

    simulate(subscriptionLink, changedData('create', rowB))
    await flush()
    expect(result.current.map((n) => n.rowId)).toEqual(['row-a', 'row-b'])
  })

  it('replaces the row on update events', async () => {
    const { result, subscriptionLink } = await renderSubscribedTree()
    await waitFor(() => expect(result.current).toHaveLength(1))

    simulate(
      subscriptionLink,
      changedData('update', { ...rowA, name: 'Renamed' }),
    )
    await waitFor(() => expect(result.current[0]?.name).toBe('Renamed'))
  })

  it('removes the row on delete events', async () => {
    const { result, subscriptionLink } = await renderSubscribedTree()
    await waitFor(() => expect(result.current).toHaveLength(1))

    simulate(subscriptionLink, changedData('delete', null, 'row-a'))
    await waitFor(() => expect(result.current).toHaveLength(0))
  })

  it('removes the descendants of a deleted row with it', async () => {
    const child = { ...rowB, parentId: 'row-a' }
    const { result, subscriptionLink } = await renderSubscribedTree([
      rowA,
      child,
    ])
    await waitFor(() => expect(result.current).toHaveLength(2))

    simulate(subscriptionLink, changedData('delete', null, 'row-a'))
    await waitFor(() => expect(result.current).toHaveLength(0))
  })

  it('ignores unknown events', async () => {
    const { result, subscriptionLink } = await renderSubscribedTree()
    await waitFor(() => expect(result.current).toHaveLength(1))

    simulate(subscriptionLink, changedData('touch', rowB))
    await flush()
    expect(result.current.map((n) => n.rowId)).toEqual(['row-a'])
  })

  it('keeps a delete applied while a refresh fetch was in flight', async () => {
    const { result, subscriptionLink } = await renderSubscribedTree(
      [rowA, rowB],
      [subtreeMock([rowA, rowB], 200)],
    )
    await waitFor(() => expect(result.current).toHaveLength(2))

    simulate(subscriptionLink, changedData('refresh', null, null))
    await flush(80)
    simulate(subscriptionLink, changedData('delete', null, 'row-b'))
    await waitFor(() => expect(result.current).toHaveLength(1))

    await flush(250)
    expect(result.current.map((n) => n.rowId)).toEqual(['row-a'])
  })

  it('refetches a tree that was cached before it subscribed', async () => {
    const harness = createHarness([subtreeMock([rowA, rowB])])
    seed(harness.client, [rowA])
    const { result } = renderCachedTree(harness)
    await waitFor(() => expect(result.current).toEqual(['row-a', 'row-b']))
  })

  it('refetches once loaded, catching a change made before it subscribed', async () => {
    const harness = createHarness([
      subtreeMock([rowA]),
      subtreeMock([rowA, rowB]),
    ])
    const { result } = renderCachedTree(harness)
    await waitFor(() => expect(result.current).toEqual(['row-a', 'row-b']))
  })

  it('lands subtree fetches in the order they were sent', async () => {
    const child = { ...rowB, parentId: 'row-a' }
    const { result, subscriptionLink } = await renderSubscribedTree(
      [rowA, child],
      [
        subtreeMock([rowA, child], 200, 'row-a'),
        subtreeMock([rowA, { ...child, name: 'Renamed' }], 0, 'row-a'),
      ],
    )
    await waitFor(() => expect(result.current).toHaveLength(2))

    simulate(subscriptionLink, changedData('subtree', null, 'row-a'))
    await flush(80)
    simulate(subscriptionLink, changedData('subtree', null, 'row-a'))
    await flush(400)
    expect(result.current[1]?.name).toBe('Renamed')
  })

  it('retries a refresh whose fetch failed', async () => {
    const { result, subscriptionLink } = await renderSubscribedTree(
      [rowA],
      [
        {
          request: {
            query: FetchSymbolSubtreeQuery,
            variables: { rootId: null },
          },
          error: new Error('offline'),
        },
        subtreeMock([rowA, rowB]),
      ],
    )
    await waitFor(() => expect(result.current).toHaveLength(1))

    simulate(subscriptionLink, changedData('refresh', null, null))
    await waitFor(() => expect(result.current).toHaveLength(2), {
      timeout: 2000,
    })
  })
})
