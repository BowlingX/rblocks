import { describe, expect, it } from 'vitest'

import type { MeasuredEditingTarget } from './measure-editing-targets.js'

import { reuseMeasuredTargets } from './measure-editing-targets.js'

function measured(key: string, top: number): MeasuredEditingTarget {
  return {
    held: { key, name: 'Agent', color: '#123456', node: key, parallel: false },
    iframeId: 'frame',
    rect: { top, left: 0, width: 100, height: 20 },
  }
}

describe('reuseMeasuredTargets', () => {
  it('returns the previous array when nothing changed', () => {
    const prev = [measured('a', 10), measured('b', 40)]
    const next = [measured('a', 10), measured('b', 40)]

    expect(reuseMeasuredTargets(prev, next)).toBe(prev)
  })

  it('keeps the identity of unchanged entries when another changes', () => {
    const prev = [measured('a', 10), measured('b', 40)]
    const next = [measured('a', 10), measured('b', 55)]

    const result = reuseMeasuredTargets(prev, next)
    expect(result).not.toBe(prev)
    expect(result[0]).toBe(prev[0])
    expect(result[1]).toBe(next[1])
  })

  it('keeps surviving identities when an entry is removed', () => {
    const prev = [measured('a', 10), measured('b', 40)]
    const next = [measured('b', 40)]

    const result = reuseMeasuredTargets(prev, next)
    expect(result).toHaveLength(1)
    expect(result[0]).toBe(prev[1])
  })

  it('adopts new entries as-is', () => {
    const prev = [measured('a', 10)]
    const next = [measured('a', 10), measured('b', 40)]

    const result = reuseMeasuredTargets(prev, next)
    expect(result[0]).toBe(prev[0])
    expect(result[1]).toBe(next[1])
  })
})
