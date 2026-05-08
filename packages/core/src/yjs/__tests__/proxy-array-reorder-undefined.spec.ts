import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { createYMapProxy } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should preserve undefined Y.Map values when reordering an array', () => {
  const ymap = doc.getMap('reorder-undefined')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const a = new Y.Map<unknown>()
  a.set('name', 'A')
  const b = new Y.Map<unknown>()
  b.set('name', undefined)
  arr.push([a, b])

  const proxy = createYMapProxy<{
    items: { name: string | undefined }[]
  }>(ymap, config)

  const json = proxy.toJSON()
  proxy.items = [json.items[1]!, json.items[0]!]

  const reordered = ymap.get('items') as Y.Array<unknown>
  const first = reordered.get(0) as Y.Map<unknown>
  const second = reordered.get(1) as Y.Map<unknown>
  expect(first.get('name')).toBeUndefined()
  expect(first.get('name')).not.toBeNull()
  expect(second.get('name')).toBe('A')
})
