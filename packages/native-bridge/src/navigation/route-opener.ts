import { BridgeError } from '#transport'

const OPENING = 'nativeRouteOpening'

/** Opens routes for `route.open` and tells each opening when its route rendered. */
export interface RouteOpener {
  /** Navigates with the location state of a new opening, which its route renders with; resolves once that route or a later one rendered, rejects when the navigation fails or the routes stop first. */
  open(navigate: (state: object) => Promise<void>): Promise<void>
  /** Takes the location state of a route that rendered and settles the openings up to its own; true when an opening rendered it. */
  rendered(state: unknown): boolean
  /** Rejects the openings whose route has not rendered, as the routes stop. */
  abandon(): void
}

interface Opening {
  number: number
  resolve: () => void
  reject: (error: unknown) => void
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
    open(navigate) {
      opened += 1
      const { promise, resolve, reject } = Promise.withResolvers<void>()
      pending.push({ number: opened, resolve, reject })
      navigate({ [OPENING]: opened }).catch(reject)
      return promise
    },
    rendered(state) {
      const number = openingOf(state)
      const settled = pending.filter((opening) => opening.number <= number)
      pending = pending.filter((opening) => opening.number > number)
      for (const opening of settled) opening.resolve()
      return settled.length > 0
    },
    abandon() {
      const abandoned = pending
      pending = []
      for (const opening of abandoned) {
        opening.reject(
          new BridgeError({
            code: 'internal',
            message: 'The routes stopped before the route rendered',
          }),
        )
      }
    },
  }
}
