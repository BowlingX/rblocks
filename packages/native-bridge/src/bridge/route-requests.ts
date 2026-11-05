import type { RouteOpen } from '#protocol'

import { BridgeError } from '#transport'

const OPENING = 'nativeRouteOpening'

const ROUTES_HANDOFF_DELAY = 1000

/** Shows `route` with `state` as its location state, which the route renders with. */
type Navigate = (route: RouteOpen, state: object) => Promise<void>

interface Request {
  readonly number: number
  readonly route: RouteOpen
  readonly resolve: () => void
  readonly reject: (error: unknown) => void
  shownBy: Navigate | null
}

/** Native's `route.open` requests of a session, which the mounted routes open and which settle once their route rendered. */
export interface RouteRequests {
  /** Opens `route` with the routes that serve the requests, or once routes do; resolves once its route or a later one rendered, rejects when the routes refuse it, or when they or the session end first. */
  open(route: RouteOpen): Promise<void>
  /**
   * Opens the requests with `navigate` until the returned function runs,
   * first the latest one unless `shown`, the location state of the route
   * shown, carries it already. A request whose routes stop before it
   * rendered waits for the next routes, and is refused when none serve
   * shortly after.
   */
  serve(navigate: Navigate, shown: unknown): () => void
  /** Takes the location state of a route that rendered and settles the requests up to its own; true when a request rendered it. */
  rendered(state: unknown): boolean
  /** Refuses the requests whose route has not rendered, as the session ends. */
  close(): void
}

function refusal(message: string) {
  return new BridgeError({ code: 'internal', message })
}

function sessionNonce() {
  return crypto.getRandomValues(new Uint32Array(2)).join('-')
}

export function createRouteRequests(): RouteRequests {
  const session = sessionNonce()
  let serving: Navigate | null = null
  let handoff: ReturnType<typeof setTimeout> | undefined
  let abandoned = false
  let opened = 0
  let pending: Request[] = []

  function openingIn(state: unknown): number {
    if (typeof state !== 'object' || state === null) return 0
    const opening: unknown = Reflect.get(state, OPENING)
    if (typeof opening !== 'object' || opening === null) return 0
    const number: unknown = Reflect.get(opening, 'number')
    const ours = Reflect.get(opening, 'session') === session
    return ours && typeof number === 'number' ? number : 0
  }

  function refuseAll(error: BridgeError) {
    const refused = pending
    pending = []
    for (const { reject } of refused) reject(error)
  }

  function show(request: Request, navigate: Navigate) {
    request.shownBy = navigate
    const state = { [OPENING]: { session, number: request.number } }
    navigate(request.route, state).catch((error: unknown) => {
      if (serving !== navigate || !pending.includes(request)) return
      pending = pending.filter((entry) => entry !== request)
      request.reject(error)
      showLatest(navigate, null)
    })
  }

  function showLatest(navigate: Navigate, shown: unknown) {
    const latest = pending.at(-1)
    if (!latest || latest.shownBy === navigate) return
    if (openingIn(shown) >= latest.number) return
    show(latest, navigate)
  }

  return {
    open(route) {
      if (abandoned) {
        return Promise.reject(refusal('No routes open the route'))
      }
      opened += 1
      const { promise, resolve, reject } = Promise.withResolvers<void>()
      const request: Request = {
        number: opened,
        route,
        resolve,
        reject,
        shownBy: null,
      }
      pending.push(request)
      if (serving) show(request, serving)
      return promise
    },
    serve(navigate, shown) {
      clearTimeout(handoff)
      abandoned = false
      serving = navigate
      showLatest(navigate, shown)
      return () => {
        if (serving !== navigate) return
        serving = null
        handoff = setTimeout(() => {
          abandoned = true
          refuseAll(refusal('The routes stopped before the route rendered'))
        }, ROUTES_HANDOFF_DELAY)
      }
    },
    rendered(state) {
      const number = openingIn(state)
      const settled = pending.filter((request) => request.number <= number)
      pending = pending.filter((request) => request.number > number)
      for (const request of settled) request.resolve()
      return settled.length > 0
    },
    close() {
      refuseAll(refusal('The session ended before the route rendered'))
    },
  }
}
