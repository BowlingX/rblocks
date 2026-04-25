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
  type YArrayProxy,
  createYMapProxy,
} from '../proxy.js'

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
  expect(value, `${ctx}: content`).toBeInstanceOf(Y.XmlFragment)
  if (value instanceof Y.XmlFragment) {
    expect(
      yXmlFragmentToProseMirrorRootNode(value, pmSchema).textContent,
      `${ctx}: textContent`,
    ).toBe(text)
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
