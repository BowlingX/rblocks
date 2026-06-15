import { expect, test } from 'vitest'

import { createYMapProxy } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should preserve undefined Y.Map values when reordering an array', () => {
  const ymap = doc.getMap('reorder-undefined')
  const proxy = createYMapProxy<{
    items: { name: string | undefined }[]
  }>(ymap, config)
  proxy.items = [{ name: 'A' }, { name: undefined }]

  const json = proxy.toJSON()
  proxy.items = [json.items[1]!, json.items[0]!]

  expect(proxy.items[0]!.name).toBeUndefined()
  expect(proxy.items[0]!.name).not.toBeNull()
  expect(proxy.items[1]!.name).toBe('A')
})
