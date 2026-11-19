import type { ApolloClient } from '@apollo/client'

import { describe, expect, it, vi } from 'vitest'

import { createCmsCache } from '#cms/apollo'

import type { CollectionRow } from './collection-row.js'

import { itemCacheId, moveCollectionItem } from './move-collection-item.js'

const rowOf = (rowId: string, orderIndex: string) =>
  ({ __typename: 'CollectionItem', rowId, orderIndex }) as CollectionRow

function setup(following: CollectionRow[] = []) {
  const cache = createCmsCache()
  const moved = rowOf('moved', 'a5')
  cache.restore({
    [itemCacheId(cache, 'moved')!]: {
      __typename: 'CollectionItem',
      rowId: 'moved',
      orderIndex: 'a5',
    },
  })
  const client = {
    cache,
    mutate: vi.fn(),
    query: vi.fn().mockResolvedValue({
      data: { collectionItemsList: following },
    }),
  }
  const cachedIndex = () =>
    cache.extract()[itemCacheId(cache, 'moved')!]?.['orderIndex']
  return {
    client,
    moved,
    cachedIndex,
    move: (previous: CollectionRow | null, next: CollectionRow | null) =>
      moveCollectionItem(
        client as unknown as ApolloClient,
        'posts',
        { row: moved, previous, next },
        true,
      ),
  }
}

const movedTo = (client: ReturnType<typeof setup>['client']) =>
  client.mutate.mock.calls[0]?.[0].variables.orderIndex as string

describe('moveCollectionItem', () => {
  it('places the row between its new neighbours, in the cache first', async () => {
    const { client, move, cachedIndex } = setup()
    await move(rowOf('first', 'a0'), rowOf('second', 'a1'))
    const orderIndex = movedTo(client)
    expect(orderIndex > 'a0' && orderIndex < 'a1').toBe(true)
    expect(cachedIndex()).toBe(orderIndex)
    expect(client.query).not.toHaveBeenCalled()
  })

  it('reads the next page’s first item when dropped after the last loaded row', async () => {
    const { client, move } = setup([rowOf('unloaded', 'a3')])
    await move(rowOf('last', 'a2'), null)
    expect(client.query).toHaveBeenCalledWith(
      expect.objectContaining({
        variables: expect.objectContaining({ after: 'last', first: 1 }),
      }),
    )
    const orderIndex = movedTo(client)
    expect(orderIndex > 'a2' && orderIndex < 'a3').toBe(true)
  })

  it('restores the cached order when the move fails', async () => {
    const { client, move, cachedIndex } = setup()
    client.mutate.mockRejectedValue(new Error('conflict'))
    await expect(move(null, rowOf('first', 'a0'))).rejects.toThrow('conflict')
    expect(cachedIndex()).toBe('a5')
  })
})
