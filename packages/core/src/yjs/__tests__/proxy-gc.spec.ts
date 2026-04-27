import { expect, test, vi } from 'vitest'
import * as Y from 'yjs'

import { getFragmentId, idToFragment } from '../proxy/index.js'

const gc = typeof globalThis.gc === 'function' ? globalThis.gc : undefined

test.skipIf(!gc)(
  'should clean up idToFragment when fragments go out of scope',
  async () => {
    function createAndRegister() {
      const fragment = new Y.XmlFragment()
      return getFragmentId(fragment)
    }

    const id = createAndRegister()
    expect(idToFragment.has(id)).toBe(true)

    await vi.waitFor(
      () => {
        gc!()
        expect(idToFragment.has(id)).toBe(false)
      },
      { timeout: 5000, interval: 100 },
    )
  },
)

test.skipIf(!gc)(
  'should clean up all fragment refs when a document is destroyed',
  async () => {
    function createDocWithFragments() {
      const tempDoc = new Y.Doc()
      const ymap = tempDoc.getMap('test')

      const fragment0 = new Y.XmlFragment()
      const fragment1 = new Y.XmlFragment()
      const item0 = new Y.Map<unknown>()
      item0.set('content', fragment0)
      const item1 = new Y.Map<unknown>()
      item1.set('content', fragment1)
      const arr = new Y.Array<unknown>()
      arr.push([item0, item1])
      ymap.set('items', arr)

      const id0 = getFragmentId(fragment0)
      const id1 = getFragmentId(fragment1)

      tempDoc.destroy()
      return { id0, id1 }
    }

    const { id0, id1 } = createDocWithFragments()
    expect(idToFragment.has(id0)).toBe(true)
    expect(idToFragment.has(id1)).toBe(true)

    await vi.waitFor(
      () => {
        gc!()
        expect(idToFragment.has(id0)).toBe(false)
        expect(idToFragment.has(id1)).toBe(false)
      },
      { timeout: 5000, interval: 100 },
    )
  },
)
