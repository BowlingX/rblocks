import { expect, test } from 'vitest'
import { prosemirrorJSONToYXmlFragment } from 'y-prosemirror'
import * as Y from 'yjs'

import {
  type RichText,
  createYMapProxy,
  getFragmentId,
  idToFragment,
} from '../proxy.js'
import { config, doc, pmSchema, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

function populate(fragment: Y.XmlFragment, text: string) {
  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text }] },
      ],
    },
    fragment,
  )
}

function setupTwoItems() {
  const ymap = doc.getMap('reassign')
  const arr = new Y.Array<unknown>()
  ymap.set('items', arr)

  const item0 = new Y.Map<unknown>()
  const frag0 = new Y.XmlFragment()
  item0.set('content', frag0)
  arr.push([item0])

  const item1 = new Y.Map<unknown>()
  const frag1 = new Y.XmlFragment()
  item1.set('content', frag1)
  arr.push([item1])

  populate(frag0, 'A')
  populate(frag1, 'B')

  const proxy = createYMapProxy<{ items: { content: RichText }[] }>(
    ymap,
    config,
  )

  return { ymap, arr, proxy, frag0, frag1 }
}

test('every live fragment must remain resolvable by its current getFragmentId', () => {
  const { proxy, frag0, frag1 } = setupTwoItems()

  const json = proxy.toJSON()

  // Trigger reassignment: assign both slots to point to id1
  proxy.items = [
    { content: json.items[1]!.content },
    { content: json.items[1]!.content },
  ] as { content: RichText }[]

  // INVARIANT: for any live fragment, resolveFragmentById(getFragmentId(f)) === f
  expect(idToFragment.get(getFragmentId(frag0))?.deref()).toBe(frag0)
  expect(idToFragment.get(getFragmentId(frag1))?.deref()).toBe(frag1)
})

test('a reassignment must not delete the slot of a still-mapped fragment', () => {
  const { proxy, frag0 } = setupTwoItems()

  const json = proxy.toJSON()
  const id0 = getFragmentId(frag0)

  // Reassignment overwrites idToFragment[id1] = WeakRef(frag0) and
  // deletes idToFragment[id0]. But frag0 is still alive — its old id
  // should remain resolvable to it (or be replaced by a new entry that
  // does), not just dropped.
  proxy.items = [
    { content: json.items[1]!.content },
    { content: json.items[1]!.content },
  ] as { content: RichText }[]

  // INVARIANT: id0 was assigned to frag0 and frag0 is still alive,
  // so anyone holding id0 must be able to resolve it back to a live
  // fragment (frag0 itself or a meaningfully equivalent successor).
  // The current implementation drops the entry entirely.
  const resolved = idToFragment.get(id0)?.deref() ?? null
  expect(resolved).not.toBeNull()
})

test('serializing a fragment after reassignment must produce a resolvable ref', () => {
  const { proxy, frag1 } = setupTwoItems()

  const json = proxy.toJSON()

  proxy.items = [
    { content: json.items[1]!.content },
    { content: json.items[1]!.content },
  ] as { content: RichText }[]

  // After reassignment, serialize again and check that the ref written
  // for frag1 actually resolves back to frag1 (not the displacing fragment).
  const json2 = proxy.toJSON()
  const placeholder = json2.items[1]!.content as unknown as {
    _$blocksRef: string
  }
  expect(idToFragment.get(placeholder._$blocksRef)?.deref()).toBe(frag1)
})
