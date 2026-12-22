import { describe, expect, it } from 'vitest'

import { createSpring } from './spring'

const FRAME = 1000 / 60

function springAt(position: number) {
  const spring = createSpring()
  spring.step(position, 0)
  return spring
}

function frames(count: number) {
  return Array.from({ length: count }, (_, index) => (index + 1) * FRAME)
}

describe('createSpring', () => {
  it('starts at its first target', () => {
    expect(createSpring().step(3, 0)).toBe(3)
  })

  it('eases to the target without swinging past it and then rests on it', () => {
    const spring = springAt(0)
    const positions = frames(90).map((time) => spring.step(1, time))
    expect(positions).toEqual(positions.toSorted((a, b) => a - b))
    expect(positions[11]).toBeGreaterThan(0.5)
    expect(positions.at(-1)).toBe(1)
  })

  it('does not swing past the target when a steady scroll stops', () => {
    const spring = springAt(0)
    const positions = frames(150).map((time, index) =>
      spring.step(Math.min((index + 1) * 0.02, 1.2), time),
    )
    expect(Math.max(...positions)).toBe(1.2)
  })

  it('moves in every frame while the target only changes in every seventh', () => {
    const spring = springAt(0)
    const positions = frames(70).map((time, index) =>
      spring.step(Math.ceil((index + 1) / 7) * 0.14, time),
    )
    const moved = positions.map(
      (position, index) => position - (positions[index - 1] ?? 0),
    )
    expect(Math.min(...moved)).toBeGreaterThan(0)
  })

  it('goes straight to the target after a reset', () => {
    const spring = springAt(0)
    spring.step(1, FRAME)
    spring.reset()
    expect(spring.step(2, 2 * FRAME)).toBe(2)
  })
})
