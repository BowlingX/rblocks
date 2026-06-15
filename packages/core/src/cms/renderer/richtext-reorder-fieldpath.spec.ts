import { expect, test } from 'vitest'
import * as Y from 'yjs'

import { defineComponent, field } from '#schema'
import { type RichText, createYMapProxy, getYTarget, isRichText } from '#yjs'

import { type SchemaRegistry, createPageDocument } from '../document.js'
import {
  createStructuredCache,
  ensureRootObserved,
  getStructured,
} from './props-cache.js'

function pm(text: string) {
  return {
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
  }
}

type Item = { quote: RichText | Record<string, unknown> }

function renderedPaths(proxy: unknown, cache = createStructuredCache()) {
  ensureRootObserved(getYTarget(proxy)!)
  const renderer = (value: unknown, fieldPath: string): unknown =>
    isRichText(value)
      ? { __path: fieldPath, __text: (value as RichText).toString() }
      : undefined
  const result = getStructured(proxy, undefined, '', renderer, cache) as {
    items: { __id: string; quote: { __path: string; __text: string } }[]
  }
  const byId = new Map<string, { path: string; text: string }>()
  for (const item of result.items) {
    byId.set(item.__id, { path: item.quote.__path, text: item.quote.__text })
  }
  return byId
}

test('richtext field paths are keyed by stable __id, not array position', () => {
  const doc = new Y.Doc()
  const proxy = createYMapProxy<{ items: Item[] }>(doc.getMap('root'), { doc })
  proxy.items = [
    { quote: pm('AAA') },
    { quote: pm('BBB') },
    { quote: pm('CCC') },
  ]

  const ids = proxy.items.map((i) => (i as unknown as { __id: string }).__id)

  const cache = createStructuredCache()
  const before = renderedPaths(proxy, cache)
  for (const id of ids) {
    expect(before.get(id)!.path).toBe(`items.${id}.quote`)
  }
  expect(before.get(ids[2]!)!.text).toContain('CCC')

  const json = proxy.toJSON()
  proxy.items = [json.items[2]!, json.items[0]!, json.items[1]!]

  const after = renderedPaths(proxy, cache)
  for (const id of ids) {
    expect(after.get(id)!.path).toBe(before.get(id)!.path)
    expect(after.get(id)!.text).toBe(before.get(id)!.text)
  }
})

test('a moved item resolves to its own fragment via the rendered field path', () => {
  const grid = defineComponent({
    type: 'grid',
    props: field.object({
      items: field.array(
        field.object({ quote: field.richtext({ label: 'Quote' }) }),
        { label: 'Items' },
      ),
    }),
    defaultValues: () => ({ items: [] }),
  })
  const registry = { grid } satisfies SchemaRegistry

  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry })
  const nodeId = doc.addNode('root', 'grid', {
    items: [{ quote: pm('first') }, { quote: pm('second') }],
  })

  const props = doc.getNodeProps(nodeId) as unknown as { items: Item[] }
  const movedId = (props.items[1] as unknown as { __id: string }).__id

  const cache = createStructuredCache()
  renderedPaths(doc.getNodeProps(nodeId), cache)

  const json = (props as unknown as { toJSON(): { items: unknown[] } }).toJSON()
  ;(props as unknown as { items: unknown[] }).items = [
    json.items[1]!,
    json.items[0]!,
  ]

  const movedFragment = (
    doc.getNodeProps(nodeId) as unknown as { items: { quote: RichText }[] }
  ).items[0]!.quote.fragment

  const fieldPath = renderedPaths(doc.getNodeProps(nodeId), cache).get(
    movedId,
  )!.path
  const resolved = doc.getRichTextFragment(nodeId, fieldPath)

  expect(resolved).toBe(movedFragment)
})
