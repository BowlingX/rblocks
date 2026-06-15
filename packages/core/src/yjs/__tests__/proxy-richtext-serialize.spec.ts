import { expect, test } from 'vitest'

import {
  type RichText,
  createYMapProxy,
  isRichText,
  isRichTextPlaceholder,
  serializeWithFragments,
} from '../proxy/index.js'
import { config, doc, pmDoc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

test('should serialize RichText values to full ProseMirror JSON', () => {
  const ymap = doc.getMap('serialize-richtext')

  const proxy = createYMapProxy<{ content: RichText; name: string }>(
    ymap,
    config,
  )
  proxy.content = pmDoc('Test content') as unknown as RichText
  proxy.name = 'Test'

  const serialized = serializeWithFragments({
    content: proxy.content,
    name: proxy.name,
  }) as Record<string, unknown>

  expect(serialized['name']).toBe('Test')

  expect(serialized['content']).toMatchSnapshot()
})

test('should serialize nested RichText in arrays', () => {
  const ymap = doc.getMap('serialize-array-richtext')

  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)
  proxy.items = [
    { name: 'Item', content: pmDoc('Hello') as unknown as RichText },
  ]

  const serialized = (
    serializeWithFragments(proxy.items) as Record<string, unknown>[]
  )[0]!

  expect(serialized['name']).toBe('Item')
  expect(serialized['content']).toMatchSnapshot()
})

test('should return placeholder from RichText.toJSON()', () => {
  const ymap = doc.getMap('richtext-tojson')

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)
  proxy.content = pmDoc('Test') as unknown as RichText
  const rt = proxy.content
  expect(isRichText(rt)).toBe(true)
  const json = (rt as unknown as RichText).toJSON()
  expect(isRichTextPlaceholder(json)).toBe(true)
})

test('should handle serializeWithFragments for arrays', () => {
  const ymap = doc.getMap('serialize-array')

  const proxy = createYMapProxy<{ content: RichText }>(ymap, config)
  proxy.content = pmDoc('Hello') as unknown as RichText
  const rt = proxy.content

  const result = serializeWithFragments([rt, 'plain'])
  expect(Array.isArray(result)).toBe(true)
  const arr = result as unknown[]
  expect(arr[1]).toBe('plain')
  expect(arr[0]).toHaveProperty('type', 'doc')
  expect(arr[0]).toHaveProperty('content')
})

test('preserves __id when serialising array-of-object items', () => {
  const ymap = doc.getMap('serialize-id')
  const proxy = createYMapProxy<{ items: { name: string }[] }>(ymap, config)
  proxy.items = [{ name: 'a' }, { name: 'b' }]

  const liveIds = proxy.items.map(
    (item) => (item as unknown as { __id?: string }).__id,
  )
  expect(liveIds.every((id) => /^[0-9a-f-]{36}$/iu.test(id ?? ''))).toBe(true)

  const serialized = serializeWithFragments(proxy.items) as {
    __id?: string
    name: string
  }[]

  expect(serialized).toHaveLength(2)
  expect(serialized[0]!.__id).toBe(liveIds[0])
  expect(serialized[1]!.__id).toBe(liveIds[1])
  expect(serialized[0]!.name).toBe('a')
})

test('does not add __id to plain non-proxy objects', () => {
  const result = serializeWithFragments({ name: 'plain' }) as Record<
    string,
    unknown
  >
  expect(result).toEqual({ name: 'plain' })
  expect(result).not.toHaveProperty('__id')
})
