import { expect, test } from 'vitest'
import * as Y from 'yjs'

import {
  type RichText,
  createYMapProxy,
  getFragmentId,
  idToFragment,
} from '../proxy/index.js'
import {
  config,
  doc,
  populateFragment,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

function setupTwoItems() {
  const ymap = doc.getMap('reassign')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const item0 = new Y.Map<unknown>()
  const frag0 = new Y.XmlFragment()
  item0.set('content', frag0)
  arr.push([item0])

  const item1 = new Y.Map<unknown>()
  const frag1 = new Y.XmlFragment()
  item1.set('content', frag1)
  arr.push([item1])

  populateFragment(frag0, 'A')
  populateFragment(frag1, 'B')

  const proxy = createYMapProxy<{ items: { content: RichText }[] }>(
    ymap,
    config,
  )

  return { ymap, arr, proxy, frag0, frag1 }
}

test('every live fragment must remain resolvable by its current getFragmentId', () => {
  const { proxy, frag0, frag1 } = setupTwoItems()

  const json = proxy.toJSON()

  proxy.items = [
    { content: json.items[1]!.content },
    { content: json.items[1]!.content },
  ] as { content: RichText }[]

  expect(idToFragment.get(getFragmentId(frag0))?.deref()).toBe(frag0)
  expect(idToFragment.get(getFragmentId(frag1))?.deref()).toBe(frag1)
})

test('a reassignment must not delete the slot of a still-mapped fragment', () => {
  const { proxy, frag0 } = setupTwoItems()

  const json = proxy.toJSON()
  const id0 = getFragmentId(frag0)

  proxy.items = [
    { content: json.items[1]!.content },
    { content: json.items[1]!.content },
  ] as { content: RichText }[]

  const resolved = idToFragment.get(id0)?.deref() ?? null
  expect(resolved).not.toBeNull()
})

test('serializing a fragment after reassignment must produce a resolvable ref', () => {
  const { proxy, frag1 } = setupTwoItems()

  const json = proxy.toJSON()

  proxy.items = [
    { content: json.items[1]!.content },
    { content: json.items[1]!.content },
  ] as { content: RichText }[]

  const json2 = proxy.toJSON()
  const placeholder = json2.items[1]!.content as unknown as {
    _$blocksRef: string
  }
  expect(idToFragment.get(placeholder._$blocksRef)?.deref()).toBe(frag1)
})
