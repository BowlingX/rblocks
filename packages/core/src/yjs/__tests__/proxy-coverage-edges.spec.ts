import { expect, test, vi } from 'vitest'
import * as Y from 'yjs'

import {
  type RichText,
  cloneIfAttached,
  createYMapProxy,
  getFragmentId,
  getPlaceholderRef,
  idToFragment,
  resolveFragmentById,
  toYjs,
} from '../proxy/index.js'
import {
  config,
  doc,
  populateFragment,
  pushItem,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('cloneIfAttached without a ctx clones synchronously', () => {
  const ymap = doc.getMap('clone-no-ctx')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)
  populateFragment(fragment, 'Hello')

  const cloned = cloneIfAttached(fragment)
  expect(cloned).not.toBe(fragment)
  // Attach the clone before reading data — Yjs types must be in a doc.
  const otherDoc = new Y.Doc()
  otherDoc.getMap('check').set('cloned', cloned)
  expect(cloned.length).toBe(fragment.length)
  expect(cloned.toString()).toBe(fragment.toString())
})

test('toYjs without a ctx clones an attached XmlFragment synchronously', () => {
  const ymap = doc.getMap('toYjs-no-ctx')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)
  populateFragment(fragment, 'Hello')

  const result = toYjs(fragment) as Y.XmlFragment
  expect(result).toBeInstanceOf(Y.XmlFragment)
  expect(result).not.toBe(fragment)
  // Attach before reading data.
  const otherDoc = new Y.Doc()
  otherDoc.getMap('check').set('cloned', result)
  expect(result.length).toBe(fragment.length)
})

test('cloneIfAttached with a detached fragment returns the same instance', () => {
  const fragment = new Y.XmlFragment()
  expect(cloneIfAttached(fragment)).toBe(fragment)
})

test('resolveFragmentById cleans up its entry when the WeakRef has been collected', () => {
  const fragment = new Y.XmlFragment()
  const id = getFragmentId(fragment)
  expect(idToFragment.has(id)).toBe(true)

  const stub = idToFragment.get(id)!
  vi.spyOn(stub, 'deref').mockReturnValue(undefined as never)

  expect(resolveFragmentById(id)).toBeNull()
  expect(idToFragment.has(id)).toBe(false)
})

test('getPlaceholderRef returns null when the marker key holds a non-string', () => {
  expect(getPlaceholderRef({ _$blocksRef: 123 })).toBeNull()
  expect(getPlaceholderRef({ _$blocksRef: undefined })).toBeNull()
  expect(getPlaceholderRef({ _$blocksRef: { nested: 'wrong' } })).toBeNull()
})

test('mergeIntoYMap falls through to a plain set when key holds a primitive', () => {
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

  expect(inner.get('count')).toBe(7)
  expect(inner.get('label')).toBe('b')
})

test('mergeIntoYArray skips snapshotting placeholders for fragments that are no longer registered', () => {
  const { proxy, fragment0 } = setupArrayWithItem('Hello')
  const json = proxy.toJSON()
  const ref = getPlaceholderRef(json.items[0]!.content) as string

  // Manually evict the WeakRef so resolveFragmentById returns null when
  // collectRelocatedSnapshots tries to pre-snapshot the source. The merge
  // should still complete (existing fragment matches the same ref via
  // collectFragmentIdsFromYjs at i=0, so no snapshot is needed anyway).
  const stub = idToFragment.get(ref)!
  vi.spyOn(stub, 'deref').mockReturnValue(undefined as never)

  proxy.items = [json.items[0], json.items[0]] as {
    name: string
    content: RichText
  }[]

  // First item still references the original fragment (by identity).
  const arr = doc.getMap('cov-arr').get('items') as Y.Array<unknown>
  expect(arr.length).toBe(2)
  expect((arr.get(0) as Y.Map<unknown>).get('content')).toBe(fragment0)
})

test('rehydrateFromPlaceholder via mergeIntoYMap is a no-op when no snapshot is present', () => {
  // Two fragments at the same map level, but the snapshot map is intentionally
  // sparse (no snapshot for the placeholder ref). The merge code should bail
  // out cleanly without touching the existing fragment.
  const ymap = doc.getMap('rehydrate-no-snapshot')
  const a = new Y.XmlFragment()
  const b = new Y.XmlFragment()
  ymap.set('a', a)
  ymap.set('b', b)
  populateFragment(a, 'A-content')
  populateFragment(b, 'B-content')

  const proxy = createYMapProxy<{ a: RichText; b: RichText }>(ymap, config)
  const json = proxy.toJSON()

  // Force the source out of the registry so the merge fast-path
  // `if (!source || source === existing)` short-circuits.
  const refB = getPlaceholderRef(json.b) as string
  const stub = idToFragment.get(refB)!
  vi.spyOn(stub, 'deref').mockReturnValue(undefined as never)

  // Now assign — the merge path runs but rehydrate bails out, leaving `a` intact.
  const before = a.toString()
  proxy.a = json.b as unknown as RichText
  expect(a.toString()).toBe(before)
})

test('proxy.items[non-numeric, non-length] = ... returns false from the set trap', () => {
  const { proxy } = setupArrayWithItem('Hello')
  // Using Reflect.set so we can read the boolean return rather than swallow it
  const ok = Reflect.set(proxy.items, 'random', 42)
  expect(ok).toBe(false)
})

test('setOnXmlFragment fallback: assigning a non-PM, non-RichText, non-placeholder value replaces the fragment', () => {
  const ymap = doc.getMap('xmlfragment-fallback')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)
  populateFragment(fragment, 'Hello')

  const proxy = createYMapProxy<{ content: RichText | string }>(ymap, config)
  // A plain string is none of: RichText / placeholder / PM-JSON. Falls through
  // to the wholesale-replace branch in setOnXmlFragment.
  proxy.content = 'plain text'

  expect(ymap.get('content')).toBe('plain text')
})

function setupArrayWithItem(text: string) {
  const ymap = doc.getMap('cov-arr')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)
  const { fragment: fragment0 } = pushItem(arr, 'Item', text)
  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)
  return { ymap, arr, proxy, fragment0 }
}
