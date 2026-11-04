const OPENING = 'nativeRouteOpening'

/** Opens routes for `route.open` and tells each opening when its route rendered. */
export interface RouteOpener {
  /** Navigates with the location state of a new opening, which its route renders with; resolves once that route or a later one rendered, with the release of what the page held back since. */
  open(navigate: (state: object) => Promise<void>): Promise<() => void>
  /** Takes the location state of a route that rendered: settles the openings up to its own and holds back what the page sends until they replied. */
  rendered(state: unknown): void
}

interface Opening {
  number: number
  settle: (release: () => void) => void
}

function openingOf(state: unknown): number {
  if (typeof state !== 'object' || state === null) return 0
  const number: unknown = Reflect.get(state, OPENING)
  return typeof number === 'number' ? number : 0
}

/** A route opener that holds back what the page sends with `hold`, from a route's render until its opening replied. */
export function createRouteOpener(hold: () => () => void): RouteOpener {
  let opened = 0
  let pending: Opening[] = []
  return {
    async open(navigate) {
      opened += 1
      const number = opened
      const { promise, resolve } = Promise.withResolvers<() => void>()
      pending.push({ number, settle: resolve })
      await navigate({ [OPENING]: number })
      return promise
    },
    rendered(state) {
      const number = openingOf(state)
      const settled = pending.filter((opening) => opening.number <= number)
      if (settled.length === 0) return
      pending = pending.filter((opening) => opening.number > number)
      const release = hold()
      for (const opening of settled) opening.settle(release)
    },
  }
}
