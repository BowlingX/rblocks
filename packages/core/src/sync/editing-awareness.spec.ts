import { describe, expect, it } from 'vitest'

import {
  MAX_EDITING_TARGET_FIELD_LENGTH,
  MAX_EDITING_TARGETS,
  normalizeEditingTargets,
  parseEditingAwareness,
} from './editing-awareness.js'

const parses = (value: unknown) => parseEditingAwareness(value) !== null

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

  it('leaves out targets that peers would reject for a field over the length limit', () => {
    const long = 'x'.repeat(MAX_EDITING_TARGET_FIELD_LENGTH + 1)
    const normalized = normalizeEditingTargets([
      { node: 'a', path: long },
      { node: long },
      { node: 'b', via: long },
      { node: 'c', path: 'content' },
    ])

    expect(normalized).toEqual([{ node: 'c', path: 'content' }])
    expect(parses({ doc: 'root', targets: normalized })).toBe(true)
  })
})

describe('parseEditingAwareness', () => {
  it('accepts a doc with node targets', () => {
    expect(parses({ doc: 'root', targets: [{ node: 'n1' }] })).toBe(true)
  })

  it('accepts field targets with a path', () => {
    expect(
      parses({
        doc: 'root',
        targets: [{ node: 'n1', path: 'items.0.body' }],
      }),
    ).toBe(true)
  })

  it('accepts an empty target list', () => {
    expect(parses({ doc: 'root', targets: [] })).toBe(true)
  })

  it('rejects non-objects', () => {
    expect(parses(null)).toBe(false)
    expect(parses('editing')).toBe(false)
  })

  it('rejects a missing or empty doc', () => {
    expect(parses({ targets: [{ node: 'n1' }] })).toBe(false)
    expect(parses({ doc: '', targets: [{ node: 'n1' }] })).toBe(false)
  })

  it('rejects non-array targets', () => {
    expect(parses({ doc: 'root', targets: 'n1' })).toBe(false)
    expect(parses({ doc: 'root' })).toBe(false)
  })

  it('rejects targets without a node id', () => {
    expect(parses({ doc: 'root', targets: [{}] })).toBe(false)
    expect(parses({ doc: 'root', targets: [{ node: '' }] })).toBe(false)
    expect(parses({ doc: 'root', targets: [{ node: 42 }] })).toBe(false)
  })

  it('rejects a non-string path', () => {
    expect(
      parses({
        doc: 'root',
        targets: [{ node: 'n1', path: 3 }],
      }),
    ).toBe(false)
  })
})

describe('parseEditingAwareness bounds', () => {
  const long = 'x'.repeat(MAX_EDITING_TARGET_FIELD_LENGTH + 1)
  const atLimit = 'x'.repeat(MAX_EDITING_TARGET_FIELD_LENGTH)

  it('accepts fields at the length limit', () => {
    expect(
      parses({
        doc: 'root',
        targets: [{ node: atLimit, path: atLimit, via: atLimit }],
      }),
    ).toBe(true)
  })

  it('rejects an overlong node, path or via', () => {
    expect(parses({ doc: 'root', targets: [{ node: long }] })).toBe(false)
    expect(
      parses({
        doc: 'root',
        targets: [{ node: 'n1', path: long }],
      }),
    ).toBe(false)
    expect(
      parses({
        doc: 'root',
        targets: [{ node: 'n1', via: long }],
      }),
    ).toBe(false)
  })
})

describe('parseEditingAwareness target count', () => {
  const targets = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ node: `node-${i}` }))

  it('accepts the cap and rejects one more', () => {
    expect(
      parses({
        doc: 'root',
        targets: targets(MAX_EDITING_TARGETS),
      }),
    ).toBe(true)
    expect(
      parses({
        doc: 'root',
        targets: targets(MAX_EDITING_TARGETS + 1),
      }),
    ).toBe(false)
  })

  it('rejects a flood of targets without reading a single element', () => {
    let reads = 0
    const flood = new Proxy(targets(100_000), {
      get(target, prop, receiver) {
        if (typeof prop === 'string' && /^\d+$/u.test(prop)) reads++
        return Reflect.get(target, prop, receiver)
      },
    })

    expect(parses({ doc: 'root', targets: flood })).toBe(false)
    expect(reads).toBe(0)
  })
})
