import { expect, it } from 'vitest'

import { reuseUnchanged } from './reuse-unchanged.js'

const entry = (id: number, x = 0) => ({ id, at: { x } })

const reuse = (prev: { id: number }[], next: { id: number }[]) =>
  reuseUnchanged(prev, next, ({ id }) => id)

it('returns the previous array for equal content', () => {
  const prev = [entry(1), entry(2)]
  expect(reuse(prev, [entry(1), entry(2)])).toBe(prev)
})

it('keeps the unchanged entries as another one changes', () => {
  const prev = [entry(1), entry(2)]
  const next = [entry(1), entry(2, 9)]
  const result = reuse(prev, next)
  expect(result).not.toBe(prev)
  expect(result[0]).toBe(prev[0])
  expect(result[1]).toBe(next[1])
})

it('keeps the others as one goes', () => {
  const prev = [entry(1), entry(2)]
  const result = reuse(prev, [entry(2)])
  expect(result).toHaveLength(1)
  expect(result[0]).toBe(prev[1])
})

it('takes new entries', () => {
  const prev = [entry(1)]
  const next = [entry(1), entry(2)]
  const result = reuse(prev, next)
  expect(result[0]).toBe(prev[0])
  expect(result[1]).toBe(next[1])
})
