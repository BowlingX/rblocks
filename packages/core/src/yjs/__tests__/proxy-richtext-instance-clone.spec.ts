import { expect, test } from 'vitest'

import { type RichText, createYMapProxy } from '../proxy/index.js'
import {
  type NamedItem,
  config,
  doc,
  expectClonedSibling,
  expectFragmentText,
  pmDoc,
  setupItemsProxy,
  setupProxyTests,
} from './proxy-test-setup.js'

setupProxyTests()

test('proxy.items.push of a spread proxy item (RichText instance) clones the fragment', () => {
  const { proxy, fragments } = setupItemsProxy('rt-instance', [
    { name: 'Original', text: 'Hello' },
  ])

  proxy.items.push({ ...proxy.items[0]!, name: 'Copy' } as NamedItem)

  expect(proxy.items.length).toBe(2)
  expectClonedSibling(proxy, {
    original: fragments[0]!,
    cloneIndex: 1,
    text: 'Hello',
    ctx: 'push spread',
  })
})

test('proxy.items[index] = ... of a spread proxy item (RichText instance) clones the fragment', () => {
  const { proxy, fragments } = setupItemsProxy('rt-instance-set', [
    { name: 'Original', text: 'Hello' },
    { name: 'Other', text: 'World' },
  ])

  proxy.items[1] = { ...proxy.items[0]!, name: 'Copy' } as NamedItem

  expectClonedSibling(proxy, {
    original: fragments[0]!,
    cloneIndex: 1,
    text: 'Hello',
    ctx: 'index-set spread',
  })
})

test('proxy.items.unshift of a spread proxy item (RichText instance) clones the fragment', () => {
  const { proxy, fragments } = setupItemsProxy('rt-instance-unshift', [
    { name: 'Original', text: 'Hello' },
  ])

  proxy.items.unshift({ ...proxy.items[0]!, name: 'Prepended' } as NamedItem)

  expect(proxy.items.length).toBe(2)
  expectClonedSibling(proxy, {
    original: fragments[0]!,
    originalIndex: 1,
    cloneIndex: 0,
    text: 'Hello',
    ctx: 'unshift spread',
  })
})

test('proxy.items.splice insert of a spread proxy item (RichText instance) clones the fragment', () => {
  const { proxy, fragments } = setupItemsProxy('rt-instance-splice', [
    { name: 'Original', text: 'Hello' },
  ])

  proxy.items.splice(1, 0, { ...proxy.items[0]!, name: 'Spliced' } as NamedItem)

  expect(proxy.items.length).toBe(2)
  expectClonedSibling(proxy, {
    original: fragments[0]!,
    cloneIndex: 1,
    text: 'Hello',
    ctx: 'splice spread',
  })
})

test('YMap proxy set with a RichText instance clones the fragment', () => {
  const ymap = doc.getMap('rt-instance-ymap')
  const proxy = createYMapProxy<{
    first: RichText
    second?: { content: RichText }
  }>(ymap, config)

  proxy.first = pmDoc('Hello') as unknown as RichText
  const fragment0 = (proxy.first as RichText).fragment

  proxy.second = { content: proxy.first }

  const f = (proxy.second!.content as RichText).fragment
  expect(f).not.toBe(fragment0)
  expectFragmentText(f, 'Hello', 'ymap-set RichText')
})

test('proxy.items.push with a live RichText instance clones the fragment', () => {
  const { proxy, fragments } = setupItemsProxy('rt-instance-bare', [
    { name: 'Original', text: 'Hello' },
  ])

  proxy.items.push({
    name: 'BareFragment',
    content: (proxy.items[0]! as { content: RichText }).content,
  } as NamedItem)

  expect(proxy.items.length).toBe(2)
  expectClonedSibling(proxy, {
    original: fragments[0]!,
    cloneIndex: 1,
    text: 'Hello',
    ctx: 'push bare fragment',
  })
})
