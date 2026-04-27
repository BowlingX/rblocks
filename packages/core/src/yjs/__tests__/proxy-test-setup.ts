import { getSchema } from '@tiptap/core'
import { StarterKit } from '@tiptap/starter-kit'
import { beforeEach, expect } from 'vitest'
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from 'y-prosemirror'
import * as Y from 'yjs'

import {
  type ProxyConfig,
  type RichText,
  type YArrayProxy,
  createYMapProxy,
  getPlaceholderRef,
} from '../proxy/index.js'

export const pmSchema = getSchema([StarterKit.configure({ undoRedo: false })])

export let doc: Y.Doc
export let config: ProxyConfig

export function setupProxyTests() {
  beforeEach(() => {
    doc = new Y.Doc()
    config = { doc }
  })
}

export function createArrayProxy<T>(initialValues: T[] = []): YArrayProxy<T> {
  const ymap = doc.getMap('wrapper')
  const arr = Y.Array.from(initialValues as Y.ContentType[])
  ymap.set('arr', arr)
  const proxy = createYMapProxy<{ arr: YArrayProxy<T> }>(ymap, config)
  return proxy.arr
}

export function getUnderlyingArray(): Y.Array<unknown> {
  const ymap = doc.getMap('wrapper')
  return ymap.get('arr') as Y.Array<unknown>
}

export function populateFragment(fragment: Y.XmlFragment, text: string) {
  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
    },
    fragment,
  )
}

export function expectFragmentText(value: unknown, text: string, ctx: string) {
  if (!(value instanceof Y.XmlFragment)) {
    throw new Error(`${ctx}: expected XmlFragment, got ${typeof value}`)
  }
  const actual = yXmlFragmentToProseMirrorRootNode(value, pmSchema).textContent
  if (actual !== text) {
    throw new Error(`${ctx}: expected textContent "${text}", got "${actual}"`)
  }
}

export function pushItem(
  arr: Y.Array<unknown>,
  name: string,
  text: string,
): { item: Y.Map<unknown>; fragment: Y.XmlFragment } {
  const item = new Y.Map<unknown>()
  const fragment = new Y.XmlFragment()
  item.set('name', name)
  item.set('content', fragment)
  arr.push([item])
  populateFragment(fragment, text)
  return { item, fragment }
}

export function setupItemsProxy(
  docKey: string,
  items: Array<{ name: string; text: string }>,
) {
  const ymap = doc.getMap(docKey)
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)
  const fragments = items.map(
    ({ name, text }) => pushItem(arr, name, text).fragment,
  )
  const proxy = createYMapProxy<{
    items: { name: string; content: RichText }[]
  }>(ymap, config)
  const json = proxy.toJSON()
  const refs = json.items.map(
    (item) => getPlaceholderRef(item!.content) as string,
  )
  for (const ref of refs) expect(ref).toBeTypeOf('string')
  return { ymap, arr, fragments, proxy, json, refs }
}

export function expectItemFragment(
  arr: Y.Array<unknown>,
  index: number,
  expected: { name: string; fragment: Y.XmlFragment; text: string },
) {
  const item = arr.get(index) as Y.Map<unknown>
  expect(item.get('name')).toBe(expected.name)
  const fragment = item.get('content') as Y.XmlFragment
  expect(fragment).toBe(expected.fragment)
  expect(
    yXmlFragmentToProseMirrorRootNode(fragment, pmSchema).textContent,
  ).toBe(expected.text)
}

export function expectFragmentTexts(
  fragments: Y.XmlFragment[],
  texts: string[],
) {
  texts.forEach((text, i) => expectFragmentText(fragments[i]!, text, String(i)))
}
