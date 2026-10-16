import { expect, test } from 'vitest'
import * as Y from 'yjs'

import {
  cloneFragment,
  cloneFragmentIfAttached,
  cloneYValue,
} from '../proxy/clone.js'
import {
  type RichText,
  RichText as RichTextClass,
  createYMapProxy,
  getYTarget,
} from '../proxy/index.js'
import { buildContainer, isListContainer, listKeys } from '../proxy/list.js'
import {
  config,
  doc,
  populateFragment,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('cloneYValue deep-clones a bare XmlFragment', () => {
  const frag = new Y.XmlFragment()
  doc.getMap('c1').set('f', frag)
  populateFragment(frag, 'Hello')

  const clone = cloneYValue(frag) as Y.XmlFragment
  expect(clone).toBeInstanceOf(Y.XmlFragment)
  expect(clone).not.toBe(frag)
})

test('cloneYValue deep-clones a nested Y.Map', () => {
  const map = new Y.Map<unknown>()
  const frag = new Y.XmlFragment()
  map.set('content', frag)
  map.set('name', 'A')
  doc.getMap('c2').set('m', map)
  populateFragment(frag, 'Hi')

  const clone = cloneYValue(map) as Y.Map<unknown>
  expect(clone).toBeInstanceOf(Y.Map)
  expect(clone).not.toBe(map)
  new Y.Doc().getMap('check').set('clone', clone)
  expect(clone.get('name')).toBe('A')
  expect(clone.get('content')).not.toBe(frag)
  expect(clone.get('content')).toBeInstanceOf(Y.XmlFragment)
})

test('cloneYValue deep-clones a Y.Array', () => {
  const arr = new Y.Array<unknown>()
  arr.push([1, 2, 3])
  doc.getMap('c3').set('a', arr)

  const clone = cloneYValue(arr) as Y.Array<unknown>
  expect(clone).toBeInstanceOf(Y.Array)
  expect(clone).not.toBe(arr)
  new Y.Doc().getMap('check').set('clone', clone)
  expect(clone.toArray()).toEqual([1, 2, 3])
})

test('cloneYValue clones a nested list container', () => {
  const inner = new Y.XmlFragment()
  doc.getMap('c4').set('f', inner)
  populateFragment(inner, 'Deep')
  const container = buildContainer([{ key: 'k0', value: cloneFragment(inner) }])
  doc.getMap('c4b').set('container', container)

  const clone = cloneYValue(container) as Y.Map<unknown>
  new Y.Doc().getMap('check').set('clone', clone)
  expect(isListContainer(clone)).toBe(true)
  expect(listKeys(clone)).toEqual(['k0'])
})

test('cloneYValue returns primitives unchanged', () => {
  expect(cloneYValue(42)).toBe(42)
  expect(cloneYValue('x')).toBe('x')
  expect(cloneYValue(null)).toBeNull()
})

test('cloneFragmentIfAttached returns detached as-is, clones attached', () => {
  const detached = new Y.XmlFragment()
  expect(cloneFragmentIfAttached(detached)).toBe(detached)

  const attached = new Y.XmlFragment()
  doc.getMap('c5').set('f', attached)
  expect(cloneFragmentIfAttached(attached)).not.toBe(attached)
})

test('getYTarget returns undefined for primitives and unregistered objects', () => {
  expect(getYTarget(null)).toBeUndefined()
  expect(getYTarget(42)).toBeUndefined()
  expect(getYTarget({})).toBeUndefined()
})

test('RichText.isEmpty reflects fragment content', () => {
  const empty = new Y.XmlFragment()
  doc.getMap('rt').set('a', empty)
  expect(new RichTextClass(empty).isEmpty).toBe(true)

  const filled = new Y.XmlFragment()
  doc.getMap('rt').set('b', filled)
  populateFragment(filled, 'x')
  expect(new RichTextClass(filled).isEmpty).toBe(false)
})

test('deleting a map key drops it on the next object write (mergeIntoYMap)', () => {
  const ymap = doc.getMap('merge-del')
  const proxy = createYMapProxy<{ obj: { a?: string; b?: string } }>(
    ymap,
    config,
  )
  proxy.obj = { a: '1', b: '2' }

  proxy.obj = { a: '1' }

  const inner = ymap.get('obj') as Y.Map<unknown>
  expect(inner.has('b')).toBe(false)
  expect(inner.get('a')).toBe('1')
})

test('assigning prosemirror JSON with content over a fragment populates it', () => {
  const ymap = doc.getMap('pm-populate')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)
  const proxy = createYMapProxy<{
    content: RichText | Record<string, unknown>
  }>(ymap, config)

  proxy.content = {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Hi' }] }],
  }

  expect(ymap.get('content')).toBe(fragment)
  expect(fragment.length).toBeGreaterThan(0)
})

test('pop and shift on an empty list return undefined', () => {
  const ymap = doc.getMap('empty-ops')
  const proxy = createYMapProxy<{ items: { name: string }[] }>(ymap, config)
  proxy.items = []

  expect(proxy.items.pop()).toBeUndefined()
  expect(proxy.items.shift()).toBeUndefined()
  expect(proxy.items.length).toBe(0)
})

test('setting length to an invalid value is a no-op; shrinking truncates', () => {
  const ymap = doc.getMap('len-ops')
  const proxy = createYMapProxy<{ items: number[] }>(ymap, config)
  proxy.items = [1, 2, 3, 4]

  expect(Reflect.set(proxy.items, 'length', -1)).toBe(false)
  expect(proxy.items.length).toBe(4)
  expect(Reflect.set(proxy.items, 'length', Number.NaN)).toBe(false)
  expect(Reflect.set(proxy.items, 'length', 1.5)).toBe(false)
  expect(proxy.items.length).toBe(4)

  proxy.items.length = 2
  expect([...proxy.items]).toEqual([1, 2])
  proxy.items.length = 3
  expect([...proxy.items]).toEqual([1, 2, null])
})

test('refuses non-index keys and writes that would pad more than a thousand nulls', () => {
  const ymap = doc.getMap('pad-ops')
  const proxy = createYMapProxy<{ items: (number | null)[] }>(ymap, config)
  proxy.items = [1]

  expect(Reflect.set(proxy.items, 'length', 5_000)).toBe(false)
  expect(Reflect.set(proxy.items, '5000', 9)).toBe(false)
  expect(Reflect.set(proxy.items, '', 9)).toBe(false)
  expect([...proxy.items]).toEqual([1])
})

test('assigning beyond the current length fills the gap with nulls', () => {
  const ymap = doc.getMap('gap-ops')
  const proxy = createYMapProxy<{ items: (number | null)[] }>(ymap, config)
  proxy.items = [1]

  proxy.items[3] = 9
  expect(proxy.items.length).toBe(4)
  expect(proxy.items[1]).toBeNull()
  expect(proxy.items[2]).toBeNull()
  expect(proxy.items[3]).toBe(9)
})

test('a non-numeric, non-length index write returns false', () => {
  const ymap = doc.getMap('bad-key')
  const proxy = createYMapProxy<{ items: number[] }>(ymap, config)
  proxy.items = [1]

  expect(Reflect.set(proxy.items, 'nope', 5)).toBe(false)
})

test('list reader helpers operate over the ordered items', () => {
  const ymap = doc.getMap('readers')
  const proxy = createYMapProxy<{ items: number[] }>(ymap, config)
  proxy.items = [10, 20, 30]

  expect(proxy.items.indexOf(20)).toBe(1)
  expect(proxy.items.indexOf(99)).toBe(-1)
  expect(proxy.items.indexOf(10, -2)).toBe(-1)
  expect(proxy.items.find((n) => n > 15)).toBe(20)
  expect(proxy.items.findIndex((n) => n > 15)).toBe(1)
  expect(proxy.items.some((n) => n > 25)).toBe(true)
  expect(proxy.items.every((n) => n > 5)).toBe(true)
  const seen: number[] = []
  proxy.items.forEach((n) => seen.push(n))
  expect(seen).toEqual([10, 20, 30])
  expect(proxy.items.toString()).toBe('10,20,30')
})

test('an array element that converts to undefined is coerced to null', () => {
  const ymap = doc.getMap('undef-coerce')
  const proxy = createYMapProxy<{ items: (string | undefined)[] }>(ymap, config)
  proxy.items = ['a', undefined, 'b']

  expect(proxy.items[1]).toBeNull()
})

test('assigning a non-prosemirror value over a fragment key replaces it', () => {
  const ymap = doc.getMap('frag-replace')
  const fragment = new Y.XmlFragment()
  ymap.set('content', fragment)
  const proxy = createYMapProxy<{ content: RichText | string }>(ymap, config)

  proxy.content = 'plain text'
  expect(ymap.get('content')).toBe('plain text')
})

test('list proxies answer copying array methods from their items', () => {
  const proxy = createYMapProxy<{ items: number[] }>(
    doc.getMap('copying-ops'),
    config,
  )
  proxy.items = [1, 2, 3]

  expect(proxy.items.slice(1)).toEqual([2, 3])
  expect(proxy.items.at(-1)).toBe(3)
  expect('sort' in proxy.items).toBe(false)
})

test('record keys named like Object.prototype members read and delete as data', () => {
  const proxy = createYMapProxy<{ bag: Record<string, string> }>(
    doc.getMap('prototype-keys'),
    config,
  )
  proxy.bag = { toJSON: 'stored', toString: 'gone', keep: 'kept' }
  expect(proxy.bag['toJSON']).toBe('stored')

  proxy.bag = { toJSON: 'stored', keep: 'kept' }
  expect(Object.keys(proxy.bag).toSorted()).toEqual(['keep', 'toJSON'])
})
