const OPENING = 'nativeRouteOpening'

/** Opens routes for `route.open` and tells each opening when its route rendered. */
export interface RouteOpener {
  /** Navigates with the location state of a new opening, which its route renders with; resolves once that route or a later one rendered. */
  open(navigate: (state: object) => Promise<void>): Promise<void>
  /** Takes the location state of a route that rendered and settles the openings up to its own; true when an opening rendered it. */
  rendered(state: unknown): boolean
}

interface Opening {
  number: number
  settle: () => void
}

function openingOf(state: unknown): number {
  if (typeof state !== 'object' || state === null) return 0
  const number: unknown = Reflect.get(state, OPENING)
  return typeof number === 'number' ? number : 0
}

export function createRouteOpener(): RouteOpener {
  let opened = 0
  let pending: Opening[] = []
  return {
    async open(navigate) {
      opened += 1
      const number = opened
      const { promise, resolve } = Promise.withResolvers<void>()
      pending.push({ number, settle: resolve })
      await navigate({ [OPENING]: number })
      return promise
    },
    rendered(state) {
      const number = openingOf(state)
      const settled = pending.filter((opening) => opening.number <= number)
      pending = pending.filter((opening) => opening.number > number)
      for (const opening of settled) opening.settle()
      return settled.length > 0
    },
  }
}
