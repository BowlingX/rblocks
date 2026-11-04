import type { RouteOpen } from '#protocol'

import { BridgeError } from '#transport'

type OpenRoute = (route: RouteOpen) => Promise<void>

interface Waiting {
  route: RouteOpen
  resolve: () => void
  reject: (error: unknown) => void
}

/** Native's `route.open` requests from the start of a session, which wait until routes mount to open them. */
export interface RouteRequests {
  /** Opens `route` with the routes that serve the requests, or once routes do. */
  open(route: RouteOpen): Promise<void>
  /** Opens the requests with `openRoute`, the waiting ones first, until the returned function runs. */
  serve(openRoute: OpenRoute): () => void
  /** Refuses the waiting requests, as the session ends. */
  close(): void
}

export function createRouteRequests(): RouteRequests {
  let serving: OpenRoute | null = null
  let waiting: Waiting[] = []
  return {
    open(route) {
      if (serving) return serving(route)
      const { promise, resolve, reject } = Promise.withResolvers<void>()
      waiting.push({ route, resolve, reject })
      return promise
    },
    serve(openRoute) {
      serving = openRoute
      const served = waiting
      waiting = []
      for (const { route, resolve, reject } of served) {
        openRoute(route).then(resolve, reject)
      }
      return () => {
        if (serving === openRoute) serving = null
      }
    },
    close() {
      const refused = waiting
      waiting = []
      for (const { reject } of refused) {
        reject(
          new BridgeError({
            code: 'internal',
            message: 'The session ended before routes opened the route',
          }),
        )
      }
    },
  }
}
