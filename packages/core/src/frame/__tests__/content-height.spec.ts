import { beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'

import type { createGrowthGuard as CreateGrowthGuard } from '../content-height.js'

const VIEWPORT = 768

let createGrowthGuard: typeof CreateGrowthGuard
let warn: MockInstance<typeof console.warn>

beforeEach(async () => {
  vi.resetModules()
  vi.restoreAllMocks()
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  ;({ createGrowthGuard } = await import('../content-height.js'))
})

/** Syncs a page whose height `page` derives from the frame's until it stops changing. */
function frameDependentPage(page: (frame: number) => number) {
  const guard = createGrowthGuard(VIEWPORT)
  let frame = 0
  let content = Number.NaN
  let syncs = 0
  for (; syncs < 200; syncs++) {
    const next = page(frame)
    if (next === content) break
    content = next
    frame = guard.follow(content, syncs === 0)
  }
  return { guard, frame, content, syncs, settled: syncs < 200 }
}

/** The frame height after each of `contents`, which grow on their own. */
function followed(contents: readonly number[]) {
  const guard = createGrowthGuard(VIEWPORT)
  return contents.map((content, sync) => guard.follow(content, sync === 0))
}

const steps = (count: number, height: (step: number) => number) =>
  Array.from({ length: count + 1 }, (_, step) => Math.round(height(step)))

describe('createGrowthGuard', () => {
  it('follows content that does not depend on the frame height', () => {
    const guard = createGrowthGuard(VIEWPORT)
    expect([
      guard.follow(400, true),
      guard.follow(500, false),
      guard.follow(600, false),
      guard.follow(300, true),
    ]).toEqual([400, 500, 600, 300])
  })

  it.each([
    ['equal rows', steps(40, (step) => 400 + step * 300)],
    ['fluid grid rows', steps(40, (step) => 400 + step * 200.1)],
    ['two fluid grid rows at a time', steps(40, (step) => 400 + step * 500.14)],
    [
      'an ease-in transition',
      steps(30, (step) => 400 + 2000 * (step / 30) ** 2),
    ],
    ['a linear transition', steps(40, (step) => 400 + 50 * step)],
  ])('never clips %s that grow on their own', (_, contents) => {
    const frames = followed(contents)

    contents.forEach((content, sync) => {
      expect(frames[sync]).toBeGreaterThanOrEqual(content)
    })
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ['a viewport-height hero', (frame: number) => frame + 200],
    [
      'two stacked viewport-height sections',
      (frame: number) => 2 * frame + 100,
    ],
    [
      'a hero with a minimum height',
      (frame: number) => Math.max(frame, 600) + 200,
    ],
    ['a 150svh hero', (frame: number) => Math.round(1.5 * frame) + 100],
    [
      'a viewport-height hero and an 80vh section',
      (frame: number) => Math.round(1.8 * frame) + 100,
    ],
    ['a 101svh hero', (frame: number) => Math.round(1.01 * frame) + 50],
  ])('holds a frame that grows with %s, and warns once', (_, page) => {
    const { frame, settled } = frameDependentPage(page)

    expect(settled).toBe(true)
    expect(frame).toBeLessThanOrEqual(VIEWPORT * 6)
    expect(warn).toHaveBeenCalledOnce()
  })

  it('holds a loop that grows by a few pixels at a time after a bounded number of syncs', () => {
    const { frame, syncs } = frameDependentPage((height) => height + 4)

    expect(syncs).toBeLessThan(70)
    expect(frame).toBeLessThan(VIEWPORT)
  })

  it('lets a hero clamped to a maximum height settle there', () => {
    const page = (frame: number) => Math.min(Math.max(frame, 500), 900) + 50

    expect(frameDependentPage(page)).toMatchObject({ frame: 950, content: 950 })
    expect(warn).not.toHaveBeenCalled()
  })

  it.each([
    ['a viewport-height hero', (frame: number) => frame + 200],
    ['a 150svh hero', (frame: number) => Math.round(1.5 * frame) + 100],
  ])(
    'grows a frame held for %s by other growth and lets it go when the content shrinks',
    (_, page) => {
      const { guard, frame } = frameDependentPage(page)
      const load = (extra: number, held: number) =>
        guard.follow(page(held) + extra, false)

      const once = load(300, frame)
      const twice = load(600, once)
      expect(twice).toBeGreaterThanOrEqual(frame + 600)
      expect(load(600, twice)).toBe(twice)
      expect(guard.follow(500, true)).toBe(500)
    },
  )
})
