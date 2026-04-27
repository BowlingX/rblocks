import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { type YArrayProxy, createYMapProxy } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should handle arrays of objects', () => {
  const ymap = doc.getMap('wrapper2')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)
  const proxy = createYMapProxy<{ items: { name: string }[] }>(ymap, config)

  proxy.items.push({ name: 'Alice' }, { name: 'Bob' })
  expect(proxy.items.length).toBe(2)
  expect(proxy.items[0]!.name).toBe('Alice')
  expect(proxy.items[1]!.name).toBe('Bob')
})

test('should allow modifying nested objects in array', () => {
  const ymap = doc.getMap('wrapper3')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)
  const proxy = createYMapProxy<{ items: { count: number }[] }>(ymap, config)

  proxy.items.push({ count: 0 })
  proxy.items[0]!.count = 10
  expect(proxy.items[0]!.count).toBe(10)
})

type NestedStructure = {
  bar: string
  baz: number
  xyz: { qux: string[] }[]
}

test('should set, read, and serialize nested structures', () => {
  const ymap = doc.getMap('deepNested1')
  const proxy = createYMapProxy<NestedStructure>(ymap, config)

  const data: NestedStructure = {
    bar: 'Test',
    baz: 12222,
    xyz: [{ qux: ['abc'] }, { qux: ['sa', 's'] }],
  }

  proxy.bar = data.bar
  proxy.baz = data.baz
  proxy.xyz = data.xyz

  expect(proxy.xyz[0]!.qux[0]).toBe('abc')
  expect(proxy.xyz[1]!.qux[1]).toBe('s')
  expect(JSON.parse(JSON.stringify(proxy))).toEqual(data)
})

test('should read from manually built Yjs structure', () => {
  const ymap = doc.getMap('deepNested2')

  // Build the structure manually with Y types
  const innerArr1 = Y.Array.from(['abc'])
  const innerMap1 = new Y.Map<unknown>([['qux', innerArr1]])
  const innerArr2 = Y.Array.from(['sa', 's'])
  const innerMap2 = new Y.Map<unknown>([['qux', innerArr2]])
  const outerArr = Y.Array.from([innerMap1, innerMap2])

  ymap.set('xyz', outerArr)
  ymap.set('bar', 'Test')
  ymap.set('baz', 12222)

  const proxy = createYMapProxy<NestedStructure>(ymap, config)
  expect(proxy.xyz[0]!.qux[0]).toBe('abc')
  expect(proxy.xyz[1]!.qux[0]).toBe('sa')
})

test('should modify nested arrays (push, set index, replace, splice)', () => {
  const ymap = doc.getMap('deepNested3')
  const proxy = createYMapProxy<NestedStructure>(ymap, config)

  proxy.xyz = [{ qux: ['a', 'b', 'c'] }]

  // Push
  proxy.xyz[0]!.qux.push('d')
  expect(proxy.xyz[0]!.qux[3]).toBe('d')

  // Set index
  proxy.xyz[0]!.qux[1] = 'modified'
  expect(proxy.xyz[0]!.qux[1]).toBe('modified')

  // Replace entire nested array
  proxy.xyz[0]!.qux = ['new1', 'new2']
  expect((proxy.xyz[0]!.qux as YArrayProxy<string>).toJSON()).toEqual([
    'new1',
    'new2',
  ])

  // Splice
  proxy.xyz[0]!.qux.splice(1, 0, 'inserted')
  expect((proxy.xyz[0]!.qux as YArrayProxy<string>).toJSON()).toEqual([
    'new1',
    'inserted',
    'new2',
  ])
})

test('should handle triple nesting: array > object > array > object > array', () => {
  type TripleNested = {
    level1: { level2: { level3: string[] }[] }[]
  }

  const ymap = doc.getMap('tripleNested')
  const proxy = createYMapProxy<TripleNested>(ymap, config)

  proxy.level1 = [
    { level2: [{ level3: ['a', 'b'] }, { level3: ['c'] }] },
    { level2: [{ level3: ['d', 'e', 'f'] }] },
  ]

  expect(proxy.level1[0]!.level2[0]!.level3[0]).toBe('a')
  expect(proxy.level1[1]!.level2[0]!.level3.length).toBe(3)
  proxy.level1[0]!.level2[0]!.level3.push('new')
  expect(proxy.level1[0]!.level2[0]!.level3[2]).toBe('new')
})

test('should overwrite objects containing arrays', () => {
  const ymap = doc.getMap('overwriteObj')
  const proxy = createYMapProxy<NestedStructure>(ymap, config)

  proxy.xyz = [{ qux: ['a'] }, { qux: ['b'] }, { qux: ['c'] }]
  proxy.xyz[1] = { qux: ['new1', 'new2'] }
  expect(proxy.xyz[0]!.qux[0]).toBe('a')
  expect((proxy.xyz[1].qux as YArrayProxy<string>).toJSON()).toEqual([
    'new1',
    'new2',
  ])
  expect(proxy.xyz[2]!.qux[0]).toBe('c')
})

test('should handle replacement after reading (proxy caching)', () => {
  const ymap = doc.getMap('readThenReplace')
  const proxy = createYMapProxy<NestedStructure>(ymap, config)

  proxy.xyz = [{ qux: ['original'] }]
  expect(proxy.xyz[0]!.qux[0]).toBe('original')
  proxy.xyz[0] = { qux: ['replaced'] }
  expect(proxy.xyz[0].qux[0]).toBe('replaced')
})

test('should handle proxy-to-proxy assignment', () => {
  const ymap = doc.getMap('proxyToProxy')
  const proxy = createYMapProxy<NestedStructure>(ymap, config)

  proxy.bar = 'Test'
  proxy.baz = 100
  proxy.xyz = [{ qux: ['a', 'b'] }]
  const xyzValue = proxy.xyz
  proxy.xyz = xyzValue as typeof proxy.xyz
  expect(proxy.xyz[0]!.qux[0]).toBe('a')
})

test('should handle read-modify-write pattern (RJSF style)', () => {
  const ymap = doc.getMap('readModifyWrite')
  const proxy = createYMapProxy<NestedStructure>(ymap, config)

  proxy.bar = 'Initial'
  proxy.baz = 1
  proxy.xyz = [{ qux: ['original'] }]

  // Read, modify, write back (simulating form state management)
  const modifiedFormData = {
    bar: `${proxy.bar} Modified`,
    baz: proxy.baz + 1,
    xyz: [...proxy.xyz, { qux: ['new item'] }],
  }

  for (const key of Object.keys(modifiedFormData)) {
    proxy[key as keyof NestedStructure] = modifiedFormData[
      key as keyof typeof modifiedFormData
    ] as never
  }

  expect(proxy.bar).toBe('Initial Modified')
  expect(proxy.baz).toBe(2)
  expect(proxy.xyz.length).toBe(2)
  expect(proxy.xyz[1]!.qux[0]).toBe('new item')
})
