import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import {
  changedData,
  createHarness,
  flush,
  subtreeMock,
  symbolRow,
} from '../symbol-tree/__tests__/apollo-harness.js'
import { symbolTreeDescriptor } from '../symbol-tree/descriptor.js'
import { useTreeChangeSubscription } from './use-tree-change-subscription.js'
import { useTreeRows } from './use-tree-rows.js'

const rowA = symbolRow({ rowId: 'row-a', documentId: 'doc-a', name: 'Alpha' })
const rowB = symbolRow({
  rowId: 'row-b',
  documentId: 'doc-b',
  name: 'Beta',
  orderIndex: 'a1',
})

function renderSubscribedTree(
  rows = [rowA],
  refetches: ReturnType<typeof subtreeMock>[] = [],
) {
  const harness = createHarness([subtreeMock(rows), ...refetches])
  const view = renderHook(
    () => {
      const { allNodes } = useTreeRows(symbolTreeDescriptor)
      useTreeChangeSubscription(symbolTreeDescriptor)
      return allNodes
    },
    { wrapper: harness.wrapper },
  )
  return { ...harness, ...view }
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
    const { result, subscriptionLink } = renderSubscribedTree()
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
    const { result, subscriptionLink } = renderSubscribedTree()
    await waitFor(() => expect(result.current).toHaveLength(1))

    simulate(
      subscriptionLink,
      changedData('update', { ...rowA, name: 'Renamed' }),
    )
    await waitFor(() => expect(result.current[0]?.name).toBe('Renamed'))
  })

  it('removes the row on delete events', async () => {
    const { result, subscriptionLink } = renderSubscribedTree()
    await waitFor(() => expect(result.current).toHaveLength(1))

    simulate(subscriptionLink, changedData('delete', null, 'row-a'))
    await waitFor(() => expect(result.current).toHaveLength(0))
  })

  it('removes the descendants of a deleted row with it', async () => {
    const child = { ...rowB, parentId: 'row-a' }
    const { result, subscriptionLink } = renderSubscribedTree([rowA, child])
    await waitFor(() => expect(result.current).toHaveLength(2))

    simulate(subscriptionLink, changedData('delete', null, 'row-a'))
    await waitFor(() => expect(result.current).toHaveLength(0))
  })

  it('ignores unknown events', async () => {
    const { result, subscriptionLink } = renderSubscribedTree()
    await waitFor(() => expect(result.current).toHaveLength(1))

    simulate(subscriptionLink, changedData('touch', rowB))
    await flush()
    expect(result.current.map((n) => n.rowId)).toEqual(['row-a'])
  })

  it('keeps a delete applied while a refresh fetch was in flight', async () => {
    const { result, subscriptionLink } = renderSubscribedTree(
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
})
