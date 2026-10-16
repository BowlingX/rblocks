import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as Y from 'yjs'
import * as z from 'zod'

import { field } from '#schema'
import {
  createYMapProxy,
  getYTarget,
  isRichText,
  isRichTextPlaceholder,
} from '#yjs'

import type { RichTextRenderFn } from '../richtext.js'

import {
  type StructuredCache,
  createStructuredCache,
  ensureRootObserved,
  getFormSnapshot,
  getStructured,
} from './props-cache.js'

const UUID = /^[0-9a-f-]{36}$/iu

let doc: Y.Doc
let renderRichText: RichTextRenderFn
let renderCount: number
let cache: StructuredCache

beforeEach(() => {
  doc = new Y.Doc()
  renderCount = 0
  renderRichText = (value) => {
    if (!isRichText(value)) return
    renderCount += 1
    return `rendered-${renderCount}`
  }
  cache = createStructuredCache()
})

function rootProxy<T extends Record<string, unknown>>(
  build: (props: Y.Map<unknown>) => void,
) {
  const propsMap = doc.getMap<unknown>('props')
  build(propsMap)
  const proxy = createYMapProxy<T>(propsMap, { doc })
  ensureRootObserved(getYTarget(proxy)!)
  return proxy
}

function structuredOf(proxy: object) {
  return getStructured(proxy, undefined, '', renderRichText, cache) as Record<
    string,
    unknown
  >
}

function itemsProxy(count: number) {
  const propsMap = doc.getMap<unknown>('props')
  const proxy = createYMapProxy<{ items: { label: string }[] }>(propsMap, {
    doc,
  })
  proxy.items = Array.from({ length: count }, (_, i) => ({ label: `${i}` }))
  ensureRootObserved(getYTarget(proxy)!)
  return proxy
}

function seedFragment(parent: Y.Map<unknown>, key: string, text: string) {
  const fragment = new Y.XmlFragment()
  parent.set(key, fragment)
  if (text) {
    const para = new Y.XmlElement('paragraph')
    para.insert(0, [new Y.XmlText(text)])
    fragment.insert(0, [para])
  }
}

function setRootKey(key: string, value: unknown) {
  doc.transact(() => {
    doc.getMap<unknown>('props').set(key, value)
  })
}

function getRootFragment(key: string) {
  return doc.getMap<unknown>('props').get(key) as Y.XmlFragment
}

describe('props-cache structural sharing', () => {
  it('returns the same reference when nothing changed', () => {
    const proxy = rootProxy<{ title: string }>((map) => {
      map.set('title', 'hello')
    })

    const first = structuredOf(proxy)
    const second = structuredOf(proxy)

    expect(second).toBe(first)
    expect(first).toEqual({ title: 'hello' })
  })

  it('produces a new reference and reflects new content on primitive change', () => {
    const proxy = rootProxy<{ title: string }>((map) => {
      map.set('title', 'a')
    })

    const before = structuredOf(proxy)
    setRootKey('title', 'b')
    const after = structuredOf(proxy)

    expect(after).not.toBe(before)
    expect(after['title']).toBe('b')
  })

  it('keeps untouched sibling object branches referentially equal', () => {
    const proxy = rootProxy<Record<string, unknown>>((map) => {
      map.set('title', 'hi')
      const meta = new Y.Map()
      meta.set('author', 'alice')
      map.set('metadata', meta)
    })

    const before = structuredOf(proxy)
    setRootKey('title', 'changed')
    const after = structuredOf(proxy)

    expect(after).not.toBe(before)
    expect(after['metadata']).toBe(before['metadata'])
  })

  it('preserves sibling references on a deep change inside a nested array item', () => {
    const proxy = itemsProxy(5)
    const before = structuredOf(proxy)
    const beforeItems = before['items'] as unknown[]

    doc.transact(() => {
      proxy.items[2]!.label = 'changed'
    })

    const after = structuredOf(proxy)
    const afterItems = after['items'] as unknown[]

    expect(afterItems).not.toBe(beforeItems)
    expect(afterItems[2]).not.toBe(beforeItems[2])
    expect(afterItems[0]).toBe(beforeItems[0])
    expect(afterItems[1]).toBe(beforeItems[1])
    expect(afterItems[3]).toBe(beforeItems[3])
    expect(afterItems[4]).toBe(beforeItems[4])
  })

  it('keeps existing array indices stable when pushing', () => {
    const proxy = itemsProxy(3)
    const before = structuredOf(proxy)
    const beforeItems = before['items'] as unknown[]

    doc.transact(() => {
      proxy.items.push({ label: '3' })
    })

    const after = structuredOf(proxy)
    const afterItems = after['items'] as unknown[]

    expect(afterItems).not.toBe(beforeItems)
    expect(afterItems).toHaveLength(4)
    expect(afterItems[0]).toBe(beforeItems[0])
    expect(afterItems[1]).toBe(beforeItems[1])
    expect(afterItems[2]).toBe(beforeItems[2])
  })

  it('keeps surviving array items stable across splice', () => {
    const proxy = itemsProxy(4)
    const before = structuredOf(proxy)
    const beforeItems = before['items'] as unknown[]
    const originalSecond = beforeItems[1]
    const originalThird = beforeItems[2]
    const originalFourth = beforeItems[3]

    doc.transact(() => {
      proxy.items.splice(0, 1)
    })

    const after = structuredOf(proxy)
    const afterItems = after['items'] as unknown[]

    expect(afterItems).toHaveLength(3)
    expect(afterItems[0]).toBe(originalSecond)
    expect(afterItems[1]).toBe(originalThird)
    expect(afterItems[2]).toBe(originalFourth)
  })

  it('preserves untouched siblings when a key is added or removed at root', () => {
    const proxy = rootProxy<Record<string, unknown>>((map) => {
      map.set('a', 1)
      const inner = new Y.Map()
      inner.set('x', 'x')
      map.set('b', inner)
    })

    const before = structuredOf(proxy)
    const beforeB = before['b']

    doc.transact(() => {
      doc.getMap<unknown>('props').set('c', 'new')
    })
    const afterAdd = structuredOf(proxy)
    expect(afterAdd['b']).toBe(beforeB)
    expect(afterAdd['c']).toBe('new')

    doc.transact(() => {
      doc.getMap<unknown>('props').delete('a')
    })
    const afterDelete = structuredOf(proxy)
    expect(afterDelete['b']).toBe(beforeB)
    expect('a' in afterDelete).toBe(false)
  })

  it('only refreshes the spine for a deep change in a nested map', () => {
    const proxy = rootProxy<Record<string, unknown>>((map) => {
      const meta = new Y.Map()
      const tags = new Y.Map()
      tags.set('color', 'red')
      meta.set('tags', tags)
      meta.set('author', 'alice')
      map.set('metadata', meta)
      map.set('keep', 'me')
    })

    const before = structuredOf(proxy)
    const beforeMeta = before['metadata'] as Record<string, unknown>
    const beforeAuthor = beforeMeta['author']
    const beforeKeep = before['keep']

    doc.transact(() => {
      const meta = doc
        .getMap<unknown>('props')
        .get('metadata') as Y.Map<unknown>
      const tags = meta.get('tags') as Y.Map<unknown>
      tags.set('color', 'blue')
    })

    const after = structuredOf(proxy)
    const afterMeta = after['metadata'] as Record<string, unknown>

    expect(afterMeta).not.toBe(beforeMeta)
    expect(afterMeta['author']).toBe(beforeAuthor)
    expect(after['keep']).toBe(beforeKeep)
  })

  it('produces a new ReactNode when a fragment is edited', () => {
    const proxy = rootProxy<Record<string, unknown>>((map) =>
      seedFragment(map, 'body', 'hello'),
    )
    const before = structuredOf(proxy)
    const beforeBody = before['body']

    doc.transact(() => {
      const fragment = getRootFragment('body')
      const text = (fragment.get(0) as Y.XmlElement).get(0) as Y.XmlText
      text.insert(text.length, '!')
    })

    const after = structuredOf(proxy)
    expect(after['body']).not.toBe(beforeBody)
  })

  it('reuses the rendered ReactNode when the parent rebuilds but the fragment is untouched', () => {
    const proxy = rootProxy<Record<string, unknown>>((map) => {
      map.set('title', 'a')
      seedFragment(map, 'body', 'hello')
    })
    const before = structuredOf(proxy)
    const beforeBody = before['body']
    const renderCountBefore = renderCount

    setRootKey('title', 'b')

    const after = structuredOf(proxy)
    expect(after).not.toBe(before)
    expect(after['body']).toBe(beforeBody)
    expect(renderCount).toBe(renderCountBefore)
  })

  it('renders a different ReactNode when an empty fragment becomes non-empty', () => {
    const proxy = rootProxy<Record<string, unknown>>((map) =>
      seedFragment(map, 'body', ''),
    )
    const before = structuredOf(proxy)
    const beforeBody = before['body']

    doc.transact(() => {
      const fragment = getRootFragment('body')
      const para = new Y.XmlElement('paragraph')
      para.insert(0, [new Y.XmlText('typed')])
      fragment.insert(0, [para])
    })

    const after = structuredOf(proxy)
    expect(after['body']).not.toBe(beforeBody)
  })

  it('rebuilds in a single pass for a multi-key transaction', () => {
    const proxy = rootProxy<Record<string, unknown>>((map) => {
      map.set('a', '1')
      map.set('b', '2')
      const keep = new Y.Map()
      keep.set('x', 'x')
      map.set('keep', keep)
    })

    const before = structuredOf(proxy)
    const beforeKeep = before['keep']

    doc.transact(() => {
      const root = doc.getMap<unknown>('props')
      root.set('a', '11')
      root.set('b', '22')
    })

    const after = structuredOf(proxy)
    expect(after).not.toBe(before)
    expect(after['a']).toBe('11')
    expect(after['b']).toBe('22')
    expect(after['keep']).toBe(beforeKeep)
  })

  it('isolates caches across two parallel docs', () => {
    const docA = doc
    const propsA = docA.getMap<unknown>('props')
    propsA.set('title', 'a')
    const proxyA = createYMapProxy<{ title: string }>(propsA, { doc: docA })
    ensureRootObserved(getYTarget(proxyA)!)

    const docB = new Y.Doc()
    const propsB = docB.getMap<unknown>('props')
    propsB.set('title', 'a')
    const proxyB = createYMapProxy<{ title: string }>(propsB, { doc: docB })
    ensureRootObserved(getYTarget(proxyB)!)

    const a1 = structuredOf(proxyA)
    const b1 = structuredOf(proxyB)
    expect(a1).not.toBe(b1)

    docB.transact(() => {
      propsB.set('title', 'b')
    })
    const b2 = structuredOf(proxyB)
    const a2 = structuredOf(proxyA)
    expect(a2).toBe(a1)
    expect(b2).not.toBe(b1)
  })

  it('does not stack listeners when ensureRootObserved is called repeatedly', () => {
    const propsMap = doc.getMap<unknown>('props')
    propsMap.set('title', 'hi')
    const proxy = createYMapProxy<{ title: string }>(propsMap, { doc })
    const target = getYTarget(proxy)!
    const observeDeepSpy = vi.spyOn(target, 'observeDeep')

    ensureRootObserved(target)
    ensureRootObserved(target)
    ensureRootObserved(target)

    expect(observeDeepSpy).toHaveBeenCalledTimes(1)
    observeDeepSpy.mockRestore()
  })

  it('caches and structurally shares when the cache root is a list container', () => {
    const wrapper = doc.getMap<unknown>('wrapper')
    const wrapperProxy = createYMapProxy<{ arr: { label: string }[] }>(
      wrapper,
      {
        doc,
      },
    )
    wrapperProxy.arr = [{ label: '0' }, { label: '1' }, { label: '2' }]
    const arrayProxy = wrapperProxy.arr
    ensureRootObserved(getYTarget(arrayProxy)!)

    const before = getStructured(
      arrayProxy,
      undefined,
      '',
      renderRichText,
      cache,
    ) as unknown[]
    const beforeFirst = before[0]

    doc.transact(() => {
      arrayProxy[2]!.label = 'changed'
    })

    const after = getStructured(
      arrayProxy,
      undefined,
      '',
      renderRichText,
      cache,
    ) as unknown[]

    expect(after).not.toBe(before)
    expect(after[0]).toBe(beforeFirst)
    expect(after[2]).not.toBe(before[2])
  })
})

describe('props-cache rich-text guard', () => {
  it('renders nothing for a map stored at a rich-text key and keeps a union branch where the key is not rich text', () => {
    const schema = field.object({
      body: field.richtext(),
      card: field.discriminatedUnion('kind', [
        field.object({ kind: z.literal('rich'), content: field.richtext() }),
        field.object({
          kind: z.literal('plain'),
          content: field.object({ text: field.string() }),
        }),
      ]),
    })
    const proxy = rootProxy<Record<string, unknown>>(() => {})
    proxy['body'] = { type: 'paragraph' }
    proxy['card'] = { kind: 'plain', content: { text: 'a' } }

    const structured = getStructured(proxy, schema, '', renderRichText, cache)

    expect(structured).toMatchObject({
      body: null,
      card: { kind: 'plain', content: { text: 'a' } },
    })
  })
})

describe('getFormSnapshot', () => {
  it('emits a richtext placeholder for fragment fields', () => {
    const propsMap = doc.getMap<unknown>('props')
    propsMap.set('title', 'hello')
    seedFragment(propsMap, 'body', 'world')
    const proxy = createYMapProxy<{ title: string; body: unknown }>(propsMap, {
      doc,
    })

    const snapshot = getFormSnapshot(proxy)
    expect(snapshot).toBeDefined()
    expect(snapshot!['title']).toBe('hello')
    expect(isRichTextPlaceholder(snapshot!['body'])).toBe(true)
  })

  it('keeps untouched sibling sub-trees referentially equal across edits', () => {
    const propsMap = doc.getMap<unknown>('props')
    propsMap.set('title', 'hi')
    const meta = new Y.Map()
    meta.set('author', 'alice')
    propsMap.set('metadata', meta)
    const proxy = createYMapProxy<Record<string, unknown>>(propsMap, { doc })

    const before = getFormSnapshot(proxy)!
    const beforeMeta = before['metadata']

    doc.transact(() => {
      propsMap.set('title', 'changed')
    })

    const after = getFormSnapshot(proxy)!
    expect(after).not.toBe(before)
    expect(after['title']).toBe('changed')
    expect(after['metadata']).toBe(beforeMeta)
  })

  it('uses an isolated cache from the renderer-side getStructured', () => {
    const propsMap = doc.getMap<unknown>('props')
    seedFragment(propsMap, 'body', 'hello')
    const proxy = createYMapProxy<Record<string, unknown>>(propsMap, { doc })

    const rendererSnapshot = getStructured(
      proxy,
      undefined,
      '',
      renderRichText,
      cache,
    ) as Record<string, unknown>
    expect(rendererSnapshot['body']).toBe('rendered-1')

    const formSnapshot = getFormSnapshot(proxy)!
    expect(isRichTextPlaceholder(formSnapshot['body'])).toBe(true)
  })
})

describe('structured snapshot __id', () => {
  it('exposes __id on each array-of-object item', () => {
    const proxy = itemsProxy(3)

    const structured = structuredOf(proxy) as { items: { __id: string }[] }

    expect(structured.items).toHaveLength(3)
    for (const item of structured.items) {
      expect(item.__id).toMatch(UUID)
    }
    const ids = structured.items.map((i) => i.__id)
    expect(new Set(ids).size).toBe(3)
  })

  it('keeps the same __id across re-snapshots when the array did not change', () => {
    const proxy = itemsProxy(2)

    const before = structuredOf(proxy) as { items: { __id: string }[] }
    const after = structuredOf(proxy) as { items: { __id: string }[] }

    expect(after.items[0]!.__id).toBe(before.items[0]!.__id)
    expect(after.items[1]!.__id).toBe(before.items[1]!.__id)
  })

  it('keeps the __id stable after editing a sibling field of an item', () => {
    const proxy = itemsProxy(2)

    const before = structuredOf(proxy) as { items: { __id: string }[] }
    const firstId = before.items[0]!.__id

    doc.transact(() => {
      proxy.items[0]!.label = 'edited'
    })

    const after = structuredOf(proxy) as {
      items: { __id: string; label: string }[]
    }
    expect(after.items[0]!.__id).toBe(firstId)
    expect(after.items[0]!.label).toBe('edited')
  })

  it('does not add __id to the top-level (root) object', () => {
    const proxy = itemsProxy(1)

    const structured = structuredOf(proxy)
    expect(structured).not.toHaveProperty('__id')
  })

  it('does not add __id to a nested object that is not an array item', () => {
    const proxy = rootProxy<{ details: { author: string } }>((propsMap) => {
      const details = new Y.Map<unknown>()
      details.set('author', 'alice')
      propsMap.set('details', details)
    })

    const structured = structuredOf(proxy) as {
      details: Record<string, unknown>
    }
    expect(structured.details).not.toHaveProperty('__id')
    expect(structured.details['author']).toBe('alice')
  })

  it('also exposes __id via getFormSnapshot for array items', () => {
    const proxy = itemsProxy(2)

    const snapshot = getFormSnapshot(proxy) as {
      items: { __id: string; label: string }[]
    }
    expect(snapshot.items[0]!.__id).toMatch(UUID)
    expect(snapshot.items[1]!.__id).toMatch(UUID)
  })
})
