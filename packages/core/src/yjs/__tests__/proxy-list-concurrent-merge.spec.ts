import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { type YArrayProxy, createYMapProxy } from '../proxy/index.js'
import { sync } from './peers.js'

interface Item {
  __id?: string
  name: string
}

function peer(clientId: number) {
  const doc = new Y.Doc()
  doc.clientID = clientId
  const proxy = createYMapProxy<{ items: Item[] }>(doc.getMap('p'), { doc })
  return { doc, proxy }
}

const names = (items: Item[]) => items.map((item) => item.name)

const stored = (item: Item) => ({ __id: item.__id, name: item.name })

const move = (items: Item[], from: number, to: number) =>
  (items as unknown as YArrayProxy<Item>).move(from, to)

test('concurrent writes of the whole list keep every item once', () => {
  const first = peer(1)
  const second = peer(2)
  first.proxy.items = [{ name: 'a' }, { name: 'b' }, { name: 'c' }]
  sync(first.doc, second.doc)

  const [a, b, c] = second.proxy.items.map(stored)
  first.proxy.items = [...first.proxy.items.map(stored), { name: 'd' }]
  second.proxy.items = [c!, a!, b!]
  sync(first.doc, second.doc)

  expect(names(first.proxy.items).toSorted()).toEqual(['a', 'b', 'c', 'd'])
  expect(names(second.proxy.items)).toEqual(names(first.proxy.items))
})

test('concurrent moves of one item keep it once', () => {
  const first = peer(1)
  const second = peer(2)
  first.proxy.items = [{ name: 'a' }, { name: 'b' }, { name: 'c' }]
  sync(first.doc, second.doc)

  move(first.proxy.items, 0, 2)
  move(second.proxy.items, 0, 1)
  sync(first.doc, second.doc)

  expect(names(first.proxy.items).toSorted()).toEqual(['a', 'b', 'c'])
  expect(names(second.proxy.items)).toEqual(names(first.proxy.items))
})

test('an item removed while another peer moves it stays removed', () => {
  const first = peer(1)
  const second = peer(2)
  first.proxy.items = [{ name: 'a' }, { name: 'b' }, { name: 'c' }]
  sync(first.doc, second.doc)

  first.proxy.items.splice(0, 1)
  move(second.proxy.items, 0, 2)
  sync(first.doc, second.doc)

  for (const { proxy } of [first, second]) {
    expect(names(proxy.items)).toEqual(['b', 'c'])
  }
})
