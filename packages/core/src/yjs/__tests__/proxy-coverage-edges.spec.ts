import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { makeYDoc } from '../make-ydoc.js'
import { type RichText, createYMapProxy, toYjs } from '../proxy/index.js'
import {
  config,
  doc,
  fragmentText,
  pmDoc,
  populateFragment,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('toYjs clones an attached XmlFragment into a new instance', () => {
  const ymap = doc.getMap('toYjs-clone')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)
  populateFragment(fragment, 'Hello')

  const result = toYjs(fragment, { pendingFragments: [] }) as Y.XmlFragment
  expect(result).toBeInstanceOf(Y.XmlFragment)
  expect(result).not.toBe(fragment)

  using otherDoc = makeYDoc()
  otherDoc.getMap('check').set('cloned', result)
  expect(fragmentText(result)).toBe('Hello')
})

test('assigning a plain object over an existing nested Y.Map updates its values', () => {
  const ymap = doc.getMap('merge-primitive-fallthrough')
  const inner = new Y.Map<unknown>()
  inner.set('count', 1)
  inner.set('label', 'a')
  ymap.set('inner', inner)

  const proxy = createYMapProxy<{ inner: { count: number; label: string } }>(
    ymap,
    config,
  )

  proxy.inner = { count: 7, label: 'b' }

  const after = ymap.get('inner') as Y.Map<unknown>
  expect(after).toBeInstanceOf(Y.Map)
  expect(after.get('count')).toBe(7)
  expect(after.get('label')).toBe('b')
  expect(proxy.inner.count).toBe(7)
  expect(proxy.inner.label).toBe('b')
})

test('proxy.items[non-numeric, non-length] = ... returns false from the set trap', () => {
  const { proxy } = setupArrayWithItem('Hello')
  const ok = Reflect.set(proxy.items, 'random', 42)
  expect(ok).toBe(false)
})

test('assigning a plain string to a richtext field replaces the fragment with the string', () => {
  const ymap = doc.getMap('xmlfragment-fallback')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)
  populateFragment(fragment, 'Hello')

  const proxy = createYMapProxy<{ content: RichText | string }>(ymap, config)
  proxy.content = 'plain text'

  expect(ymap.get('content')).toBe('plain text')
})

function setupArrayWithItem(text: string) {
  const ymap = doc.getMap('cov-arr')
  const proxy = createYMapProxy<{
    items: { name: string; content: RichText | Record<string, unknown> }[]
  }>(ymap, config)
  proxy.items = [{ name: 'Item', content: pmDoc(text) }]
  return { ymap, proxy }
}
