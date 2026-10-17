import type { Faker } from '@faker-js/faker'

import { uuid7 } from '#random.js'

export interface Planner {
  faker: Faker
  /** Time-ordered preset ids, so ids sort like the planned creation order. */
  nextId: () => string
  scale: number
}

export function createPlanner(
  faker: Faker,
  idFaker: Faker,
  startMs: number,
  scale: number,
): Planner {
  let at = startMs
  return {
    faker,
    nextId: () => uuid7(idFaker, (at += 37)),
    scale,
  }
}

/** A count at the seed's scale, never below one. */
export function scaled(scale: number, count: number) {
  return Math.max(1, Math.round(count * scale))
}
