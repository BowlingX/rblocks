import { test, expect } from 'vitest'
import * as Y from 'yjs'

import { type RichText, createYMapProxy } from '../proxy/index.js'
import {
  config,
  doc,
  expectFragmentText,
  populateFragment,
  pushItem,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

function setupArr(text = 'Hello') {
  const ymap = doc.getMap('mut')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const { fragment: fragment0 } = pushItem(arr, 'Original', text)

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)

  return { ymap, arr, proxy, fragment0 }
}

test('proxy.items.push with a placeholder ref clones the source fragment', () => {
  const { proxy, arr, fragment0 } = setupArr('Hello')
  const json = proxy.toJSON()

  proxy.items.push({
    ...json.items[0],
    name: 'Copy',
  } as { name: string; content: RichText })

  expect(arr.length).toBe(2)
  expect((arr.get(0) as Y.Map<unknown>).get('content')).toBe(fragment0)
  const f1 = (arr.get(1) as Y.Map<unknown>).get('content')
  expect(f1).not.toBe(fragment0)
  expectFragmentText(f1, 'Hello', 'push')
})

test('proxy.items.unshift with a placeholder ref clones the source fragment', () => {
  const { proxy, arr, fragment0 } = setupArr('Hello')
  const json = proxy.toJSON()

  proxy.items.unshift({
    ...json.items[0],
    name: 'Prepended',
  } as { name: string; content: RichText })

  expect(arr.length).toBe(2)
  const f0 = (arr.get(0) as Y.Map<unknown>).get('content')
  expect(f0).not.toBe(fragment0)
  expectFragmentText(f0, 'Hello', 'unshift[0]')
  expect((arr.get(1) as Y.Map<unknown>).get('content')).toBe(fragment0)
})

test('proxy.items.splice insert with a placeholder ref clones the source fragment', () => {
  const { proxy, arr, fragment0 } = setupArr('Hello')
  const json = proxy.toJSON()

  proxy.items.splice(1, 0, {
    ...json.items[0],
    name: 'Spliced',
  } as { name: string; content: RichText })

  expect(arr.length).toBe(2)
  expect((arr.get(0) as Y.Map<unknown>).get('content')).toBe(fragment0)
  const f1 = (arr.get(1) as Y.Map<unknown>).get('content')
  expect(f1).not.toBe(fragment0)
  expectFragmentText(f1, 'Hello', 'splice')
})

test('proxy.items[index] = ... with a placeholder ref clones the source fragment', () => {
  const ymap = doc.getMap('mut-set')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const { fragment: fragment0 } = pushItem(arr, 'Original', 'Hello')
  pushItem(arr, 'Other', 'World')

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)

  const json = proxy.toJSON()
  proxy.items[1] = {
    ...json.items[0],
    name: 'Replaced',
  } as { name: string; content: RichText }

  expect((arr.get(0) as Y.Map<unknown>).get('content')).toBe(fragment0)
  const f1 = (arr.get(1) as Y.Map<unknown>).get('content')
  expectFragmentText(f1, 'Hello', 'index-set')
})

test('proxy.items.push with a value beyond the array tail (set on out-of-range index) clones the source fragment', () => {
  const { proxy, arr, fragment0 } = setupArr('Hello')
  const json = proxy.toJSON()

  proxy.items[5] = {
    ...json.items[0],
    name: 'Far',
  } as { name: string; content: RichText }

  expect(arr.length).toBe(6)
  expect((arr.get(0) as Y.Map<unknown>).get('content')).toBe(fragment0)
  const f5 = (arr.get(5) as Y.Map<unknown>).get('content')
  expect(f5).not.toBe(fragment0)
  expectFragmentText(f5, 'Hello', 'index-set out-of-range')
})

test('YMap proxy set with a value containing a placeholder ref clones the source fragment', () => {
  const ymap = doc.getMap('ymap-set')
  const fragment0 = new Y.XmlFragment()
  ymap.set('first', fragment0)
  populateFragment(fragment0, 'Hello')

  const proxy = createYMapProxy<{
    first: RichText
    second?: { content: RichText }
  }>(ymap, config)

  const json = proxy.toJSON()
  proxy.second = {
    content: json.first,
  }

  const second = ymap.get('second') as Y.Map<unknown>
  const f = second.get('content')
  expect(f).not.toBe(fragment0)
  expectFragmentText(f, 'Hello', 'ymap-set')
})

test('YMap proxy set into an EXISTING Y.Map (merge path) clones the source fragment', () => {
  const ymap = doc.getMap('ymap-merge')
  const fragment0 = new Y.XmlFragment()
  ymap.set('first', fragment0)

  const secondMap = new Y.Map<unknown>()
  const placeholderFragment = new Y.XmlFragment()
  secondMap.set('content', placeholderFragment)
  ymap.set('second', secondMap)

  populateFragment(fragment0, 'Hello')

  const proxy = createYMapProxy<{
    first: RichText
    second: { content: RichText }
  }>(ymap, config)

  const json = proxy.toJSON()
  proxy.second = {
    content: json.first,
  }

  const f = (ymap.get('second') as Y.Map<unknown>).get('content')
  expectFragmentText(f, 'Hello', 'ymap-set merge')
})
