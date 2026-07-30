import { describe, expect, it } from 'vitest'
import * as Y from 'yjs'

import {
  directChildKey,
  eventBranchKey,
  eventBranchKeyIn,
} from './event-branch-key.js'

function createBranches(ids: string[]) {
  const doc = new Y.Doc()
  const root = doc.getMap('values') as Y.Map<Y.Map<unknown>>
  const branches = ids.map((id) => {
    const node = new Y.Map<unknown>()
    const props = new Y.Map<unknown>()
    node.set('props', props)
    root.set(id, node)
    return props
  })
  return { doc, root, branches }
}

describe('eventBranchKey', () => {
  it('reports the branch key for every event of a multi-branch transaction', () => {
    const ids = ['a', 'b', 'c']
    const { doc, root, branches } = createBranches(ids)
    // What props-cache does: each branch carries its own deep observer, which
    // is what corrupts `YEvent.path` for the root's deep observer.
    for (const props of branches) props.observeDeep(() => {})

    const seen: Array<string | null> = []
    root.observeDeep((events) => {
      for (const event of events) {
        seen.push(eventBranchKey(root, event.target))
      }
    })

    doc.transact(() => {
      for (const props of branches) props.set('image', 'asset-id')
    })

    expect(seen).toEqual(ids)
  })

  it('walks up from a nested target', () => {
    const { doc, root, branches } = createBranches(['a'])
    const nested = new Y.Map<unknown>()
    branches[0]!.set('meta', nested)

    let key: string | null = null
    root.observeDeep((events) => {
      key = eventBranchKey(root, events[0]!.target)
    })
    doc.transact(() => nested.set('copyright', 'me'))

    expect(key).toBe('a')
  })

  it('returns null for a target outside the root', () => {
    const { doc, root } = createBranches(['a'])
    const other = doc.getMap('elsewhere') as Y.Map<unknown>
    other.set('x', 1)

    expect(eventBranchKey(root, other)).toBeNull()
  })

  it('resolves against whichever of several roots contains the target', () => {
    const { root, branches } = createBranches(['a'])
    const otherDoc = new Y.Doc()
    const otherRoot = otherDoc.getMap('values') as Y.Map<Y.Map<unknown>>
    const roots = new Set<object>([root, otherRoot])

    expect(eventBranchKeyIn(roots, branches[0]!)).toBe('a')
  })

  it('keys direct children only, ignoring deeper targets', () => {
    const { root, branches } = createBranches(['a'])
    const node = root.get('a')!

    expect(directChildKey(root, node)).toBe('a')
    expect(directChildKey(root, branches[0]!)).toBeNull()
  })
})
