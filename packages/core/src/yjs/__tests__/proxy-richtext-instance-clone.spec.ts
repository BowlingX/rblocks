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
  const ymap = doc.getMap('rt-instance')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const { fragment: fragment0 } = pushItem(arr, 'Original', text)

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)

  return { ymap, arr, proxy, fragment0 }
}

test('proxy.items.push of a spread proxy item (RichText instance) clones the fragment', () => {
  const { proxy, arr, fragment0 } = setupArr('Hello')

  const first = proxy.items[0]!
  proxy.items.push({ ...first, name: 'Copy' })

  expect(arr.length).toBe(2)
  expect((arr.get(0) as Y.Map<unknown>).get('content')).toBe(fragment0)
  const f1 = (arr.get(1) as Y.Map<unknown>).get('content')
  expect(f1).not.toBe(fragment0)
  expectFragmentText(f1, 'Hello', 'push spread')
})

test('proxy.items[index] = ... of a spread proxy item (RichText instance) clones the fragment', () => {
  const ymap = doc.getMap('rt-instance-set')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const { fragment: fragment0 } = pushItem(arr, 'Original', 'Hello')
  pushItem(arr, 'Other', 'World')

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)

  const first = proxy.items[0]!
  proxy.items[1] = { ...first, name: 'Copy' } as {
    name: string
    content: RichText
  }

  expect((arr.get(0) as Y.Map<unknown>).get('content')).toBe(fragment0)
  const f1 = (arr.get(1) as Y.Map<unknown>).get('content')
  expect(f1).not.toBe(fragment0)
  expectFragmentText(f1, 'Hello', 'index-set spread')
})

test('proxy.items.unshift of a spread proxy item (RichText instance) clones the fragment', () => {
  const { proxy, arr, fragment0 } = setupArr('Hello')

  const first = proxy.items[0]!
  proxy.items.unshift({ ...first, name: 'Prepended' })

  expect(arr.length).toBe(2)
  const f0 = (arr.get(0) as Y.Map<unknown>).get('content')
  expect(f0).not.toBe(fragment0)
  expectFragmentText(f0, 'Hello', 'unshift spread')
  expect((arr.get(1) as Y.Map<unknown>).get('content')).toBe(fragment0)
})

test('proxy.items.splice insert of a spread proxy item (RichText instance) clones the fragment', () => {
  const { proxy, arr, fragment0 } = setupArr('Hello')

  const first = proxy.items[0]!
  proxy.items.splice(1, 0, { ...first, name: 'Spliced' })

  expect(arr.length).toBe(2)
  expect((arr.get(0) as Y.Map<unknown>).get('content')).toBe(fragment0)
  const f1 = (arr.get(1) as Y.Map<unknown>).get('content')
  expect(f1).not.toBe(fragment0)
  expectFragmentText(f1, 'Hello', 'splice spread')
})

test('YMap proxy set with a RichText instance clones the fragment', () => {
  const ymap = doc.getMap('rt-instance-ymap')
  const fragment0 = new Y.XmlFragment()
  ymap.set('first', fragment0)
  populateFragment(fragment0, 'Hello')

  const proxy = createYMapProxy<{
    first: RichText
    second?: { content: RichText }
  }>(ymap, config)

  proxy.second = { content: proxy.first }

  const second = ymap.get('second') as Y.Map<unknown>
  const f = second.get('content')
  expect(f).not.toBe(fragment0)
  expectFragmentText(f, 'Hello', 'ymap-set RichText')
})

test('proxy.items.push with a bare attached Y.XmlFragment clones the fragment', () => {
  const { proxy, arr, fragment0 } = setupArr('Hello')

  proxy.items.push({
    name: 'BareFragment',
    content: fragment0 as unknown as RichText,
  })

  expect(arr.length).toBe(2)
  expect((arr.get(0) as Y.Map<unknown>).get('content')).toBe(fragment0)
  const f1 = (arr.get(1) as Y.Map<unknown>).get('content')
  expect(f1).not.toBe(fragment0)
  expectFragmentText(f1, 'Hello', 'push bare fragment')
})
