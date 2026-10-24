import { describe, expect, it } from 'vitest'

import {
  isEditingAwarenessState,
  MAX_EDITING_TARGET_FIELD_LENGTH,
  MAX_EDITING_TARGETS,
  normalizeEditingTargets,
} from './editing-awareness.js'

describe('normalizeEditingTargets', () => {
  it('lets a whole-node claim subsume field claims on the same node', () => {
    expect(
      normalizeEditingTargets([
        { node: 'a', path: 'content' },
        { node: 'a' },
        { node: 'b', path: 'content' },
      ]),
    ).toEqual([{ node: 'a' }, { node: 'b', path: 'content' }])
  })

  it('collapses duplicates while keeping order', () => {
    expect(
      normalizeEditingTargets([{ node: 'b' }, { node: 'a' }, { node: 'b' }]),
    ).toEqual([{ node: 'b' }, { node: 'a' }])
  })

  it('caps the list', () => {
    const targets = Array.from({ length: MAX_EDITING_TARGETS + 4 }, (_, i) => ({
      node: `node-${i}`,
    }))
    expect(normalizeEditingTargets(targets)).toHaveLength(MAX_EDITING_TARGETS)
  })
})

describe('isEditingAwarenessState', () => {
  it('accepts a doc with node targets', () => {
    expect(
      isEditingAwarenessState({ doc: 'root', targets: [{ node: 'n1' }] }),
    ).toBe(true)
  })

  it('accepts field targets with a path', () => {
    expect(
      isEditingAwarenessState({
        doc: 'root',
        targets: [{ node: 'n1', path: 'items.0.body' }],
      }),
    ).toBe(true)
  })

  it('accepts an empty target list', () => {
    expect(isEditingAwarenessState({ doc: 'root', targets: [] })).toBe(true)
  })

  it('rejects non-objects', () => {
    expect(isEditingAwarenessState(null)).toBe(false)
    expect(isEditingAwarenessState('editing')).toBe(false)
  })

  it('rejects a missing or empty doc', () => {
    expect(isEditingAwarenessState({ targets: [{ node: 'n1' }] })).toBe(false)
    expect(
      isEditingAwarenessState({ doc: '', targets: [{ node: 'n1' }] }),
    ).toBe(false)
  })

  it('rejects non-array targets', () => {
    expect(isEditingAwarenessState({ doc: 'root', targets: 'n1' })).toBe(false)
    expect(isEditingAwarenessState({ doc: 'root' })).toBe(false)
  })

  it('rejects targets without a node id', () => {
    expect(isEditingAwarenessState({ doc: 'root', targets: [{}] })).toBe(false)
    expect(
      isEditingAwarenessState({ doc: 'root', targets: [{ node: '' }] }),
    ).toBe(false)
    expect(
      isEditingAwarenessState({ doc: 'root', targets: [{ node: 42 }] }),
    ).toBe(false)
  })

  it('rejects a non-string path', () => {
    expect(
      isEditingAwarenessState({
        doc: 'root',
        targets: [{ node: 'n1', path: 3 }],
      }),
    ).toBe(false)
  })
})

describe('isEditingAwarenessState bounds', () => {
  const long = 'x'.repeat(MAX_EDITING_TARGET_FIELD_LENGTH + 1)
  const atLimit = 'x'.repeat(MAX_EDITING_TARGET_FIELD_LENGTH)

  it('accepts fields at the length limit', () => {
    expect(
      isEditingAwarenessState({
        doc: 'root',
        targets: [{ node: atLimit, path: atLimit, via: atLimit }],
      }),
    ).toBe(true)
  })

  it('rejects an overlong node, path or via', () => {
    expect(
      isEditingAwarenessState({ doc: 'root', targets: [{ node: long }] }),
    ).toBe(false)
    expect(
      isEditingAwarenessState({
        doc: 'root',
        targets: [{ node: 'n1', path: long }],
      }),
    ).toBe(false)
    expect(
      isEditingAwarenessState({
        doc: 'root',
        targets: [{ node: 'n1', via: long }],
      }),
    ).toBe(false)
  })
})
