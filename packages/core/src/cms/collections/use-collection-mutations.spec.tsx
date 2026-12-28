import type { ReactNode } from 'react'

import { ApolloClient, ApolloLink } from '@apollo/client'
import { ApolloProvider } from '@apollo/client/react'
import { renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import * as z from 'zod'

import { createCmsCache } from '#cms/apollo'
import { defineCollection } from '#schema/collection.js'
import { field } from '#schema/fields/index.js'

import { itemCacheId } from './move-collection-item.js'
import { useCollectionMutations } from './use-collection-mutations.js'

const faqs = defineCollection({
  name: 'faqs',
  titleField: 'question',
  fields: z.object({ question: field.string() }),
})

const row = { rowId: 'a', revision: 3 }

function setup() {
  const cache = createCmsCache()
  const id = itemCacheId(cache, row.rowId)!
  cache.restore({ [id]: { __typename: 'CollectionItem', rowId: row.rowId } })
  const client = new ApolloClient({ cache, link: ApolloLink.empty() })
  const mutate = vi.spyOn(client, 'mutate').mockResolvedValue({ data: {} })
  const onListChanged = vi.fn()
  const { result, rerender } = renderHook(
    () => useCollectionMutations(faqs, onListChanged),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <ApolloProvider client={client}>{children}</ApolloProvider>
      ),
    },
  )
  const sent = () => mutate.mock.calls[0]![0]
  return {
    result,
    rerender,
    mutate,
    onListChanged,
    sent,
    updateCache: () => sent().update?.(cache, { data: {} }, { variables: {} }),
    isCached: () => id in cache.extract(),
  }
}

describe('useCollectionMutations', () => {
  it('keeps the mutations between renders', () => {
    const { result, rerender } = setup()
    const first = result.current
    rerender()
    expect(result.current).toBe(first)
  })

  it('restores with the parsed data and place, or with null for the kept data', async () => {
    const { result, mutate, onListChanged, sent } = setup()
    const data = { question: 'Why?' }
    await result.current.restore(row, data, { parentId: 'parent' })
    expect(sent().variables).toEqual({
      id: 'a',
      revision: 3,
      data,
      parentId: 'parent',
      toRoot: false,
    })
    expect(onListChanged).toHaveBeenCalledExactlyOnceWith('faqs')

    await result.current.restore(row)
    expect(mutate.mock.calls[1]![0].variables).toMatchObject({
      data: null,
      parentId: null,
      toRoot: false,
    })
  })

  it.each(['remove', 'purge'] as const)(
    'drops the item from the cache once %s succeeds',
    async (write) => {
      const { result, onListChanged, sent, updateCache, isCached } = setup()
      await result.current[write](row)
      expect(sent().variables).toEqual({ id: 'a', revision: 3 })
      expect(isCached()).toBe(true)
      updateCache()
      expect(isCached()).toBe(false)
      expect(onListChanged).toHaveBeenCalledExactlyOnceWith('faqs')
    },
  )

  it('resolves with the number of items the trash lost', async () => {
    const { result, mutate, onListChanged, sent } = setup()
    mutate.mockResolvedValueOnce({
      data: { emptyCollectionTrash: { result: 4 } },
    })
    await expect(result.current.emptyTrash()).resolves.toBe(4)
    expect(sent().variables).toEqual({ collection: 'faqs' })
    expect(onListChanged).toHaveBeenCalledExactlyOnceWith('faqs')

    await expect(result.current.emptyTrash()).resolves.toBe(0)
  })

  it('leaves the lists alone when a write fails', async () => {
    const { result, mutate, onListChanged } = setup()
    mutate.mockRejectedValue(new Error('offline'))
    await expect(result.current.purge(row)).rejects.toThrow('offline')
    await expect(result.current.restore(row)).rejects.toThrow('offline')
    await expect(result.current.emptyTrash()).rejects.toThrow('offline')
    expect(onListChanged).not.toHaveBeenCalled()
  })
})
