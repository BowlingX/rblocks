import { getSchema } from '@tiptap/core'
import { StarterKit } from '@tiptap/starter-kit'
import {
  prosemirrorJSONToYXmlFragment,
  yXmlFragmentToProseMirrorRootNode,
} from '@tiptap/y-tiptap'
import { beforeEach, expect } from 'vitest'
import * as Y from 'yjs'

import {
  type ProxyConfig,
  type RichText,
  type YArrayProxy,
  createYMapProxy,
  getYTarget,
  isRichText,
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

export function pmDoc(text: string) {
  return {
    type: 'doc',
    content: text ? [paragraph(text)] : [],
  }
}

export function paragraph(text: string) {
  return { type: 'paragraph', content: [{ type: 'text', text }] }
}

export function paragraphs(...texts: string[]) {
  return { type: 'doc', content: texts.map((text) => paragraph(text)) }
}

export function fragmentOf(value: unknown) {
  if (!isRichText(value)) throw new Error('expected RichText')
  return value.fragment
}

export function createArrayProxy<T>(initialValues: T[] = []) {
  const ymap = doc.getMap('wrapper')
  const proxy = createYMapProxy<{ arr: YArrayProxy<T> }>(ymap, config)
  proxy.arr = initialValues as YArrayProxy<T>
  return proxy.arr
}

export function populateFragment(fragment: Y.XmlFragment, text: string) {
  prosemirrorJSONToYXmlFragment(pmSchema, pmDoc(text), fragment)
}

export function fragmentText(fragment: Y.XmlFragment) {
  return yXmlFragmentToProseMirrorRootNode(fragment, pmSchema).textContent
}

export function expectFragmentText(value: unknown, text: string, ctx: string) {
  const fragment = isRichText(value) ? value.fragment : value
  if (!(fragment instanceof Y.XmlFragment)) {
    throw new Error(
      `${ctx}: expected XmlFragment/RichText, got ${typeof value}`,
    )
  }
  const actual = fragmentText(fragment)
  if (actual !== text) {
    throw new Error(`${ctx}: expected textContent "${text}", got "${actual}"`)
  }
}

export interface ItemSeed {
  name: string
  text: string
}

export const SEED: ItemSeed[] = [
  { name: 'a', text: 'AAA' },
  { name: 'b', text: 'BBB' },
  { name: 'c', text: 'CCC' },
]

export function itemIds(items: unknown[]) {
  return items.map((item) => (item as { __id?: string }).__id)
}

export function asList<T = unknown>(items: unknown[]) {
  return items as YArrayProxy<T>
}

export function containerOf(value: unknown) {
  return getYTarget(value) as Y.Map<unknown>
}

/** Collects the target of every deep event on the Yjs type behind `value`. */
export function observeDeepTargets(value: unknown) {
  const targets: unknown[] = []
  containerOf(value).observeDeep((events) => {
    for (const event of events) targets.push(event.target)
  })
  return targets
}

/** Counts deep events on the Yjs type behind `value`; call the result to read the count. */
export function countDeepEvents(value: unknown) {
  let count = 0
  containerOf(value).observeDeep((events) => {
    count += events.length
  })
  return () => count
}

/**
 * Build an `items` object-array through the proxy so it materialises as a list
 * container (the production shape). Returns the proxy plus the live richtext
 * fragments and item ids, read back through the proxy.
 */
export function setupItemsProxy(docKey: string, items: ItemSeed[]) {
  const ymap = doc.getMap(docKey)
  const proxy = createYMapProxy<{
    items: { name: string; content: RichText | Record<string, unknown> }[]
  }>(ymap, config)
  proxy.items = items.map(({ name, text }) => ({ name, content: pmDoc(text) }))

  const fragments = proxy.items.map((item) => {
    if (!isRichText(item.content)) throw new Error('content is not RichText')
    return item.content.fragment
  })
  const ids = itemIds(proxy.items).filter(
    (id): id is string => typeof id === 'string',
  )
  expect(ids).toHaveLength(items.length)

  return { ymap, proxy, fragments, ids, json: proxy.toJSON() }
}

export interface NamedItem {
  name: string
  content: RichText
}

export function itemContentFragment(item: unknown) {
  const content = (item as { content: unknown }).content
  if (!isRichText(content)) throw new Error('content is not RichText')
  return content.fragment
}

/**
 * Asserts the common clone shape after an insert: the original item keeps
 * `fragment0`, and the newly-added item at `cloneIndex` carries a *different*
 * fragment instance whose text matches `text`.
 */
export function expectClonedSibling(
  proxy: { items: unknown[] },
  options: {
    original: Y.XmlFragment
    originalIndex?: number
    cloneIndex: number
    text: string
    ctx: string
  },
) {
  const { original, originalIndex = 0, cloneIndex, text, ctx } = options
  expect(itemContentFragment(proxy.items[originalIndex])).toBe(original)
  const clone = itemContentFragment(proxy.items[cloneIndex])
  expect(clone).not.toBe(original)
  expectFragmentText(clone, text, ctx)
}

export function expectItemFragment(
  proxy: {
    items: { name: string; content: RichText | Record<string, unknown> }[]
  },
  index: number,
  expected: { name: string; fragment: Y.XmlFragment; text: string },
) {
  const item = proxy.items[index]!
  expect((item as { name: string }).name).toBe(expected.name)
  const fragment = itemContentFragment(item)
  expect(fragment).toBe(expected.fragment)
  expect(fragmentText(fragment)).toBe(expected.text)
}

export function expectFragmentTexts(
  fragments: Y.XmlFragment[],
  texts: string[],
) {
  texts.forEach((text, i) => expectFragmentText(fragments[i]!, text, String(i)))
}
