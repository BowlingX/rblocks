import type { DataRouter } from 'react-router'

import type { RouteOpen } from '#protocol'

import { BridgeError } from '#transport'

interface Request {
  readonly opening: number
  readonly route: RouteOpen
  readonly resolve: () => void
  readonly reject: (error: unknown) => void
}

export interface SessionRouter {
  readonly router: DataRouter
  navigate(route: RouteOpen, opening: number): Promise<void>
}

export interface RouteRequests {
  open(route: RouteOpen): Promise<void>
  serve(create: () => SessionRouter): DataRouter
  rendered(opening: number): boolean
  close(): void
}

export function createRouteRequests(): RouteRequests {
  let session: SessionRouter | null = null
  let opened = 0
  let pending: Request[] = []

  function show(request: Request) {
    session
      ?.navigate(request.route, request.opening)
      .catch((error: unknown) => {
        if (!pending.includes(request)) return
        pending = pending.filter((entry) => entry !== request)
        request.reject(error)
      })
  }

  return {
    open(route) {
      opened += 1
      const { promise, resolve, reject } = Promise.withResolvers<void>()
      const request = { opening: opened, route, resolve, reject }
      pending.push(request)
      show(request)
      return promise
    },
    serve(create) {
      if (session) return session.router
      session = create()
      const latest = pending.at(-1)
      if (latest) show(latest)
      return session.router
    },
    rendered(opening) {
      const settled = pending.filter((request) => request.opening <= opening)
      pending = pending.filter((request) => request.opening > opening)
      for (const request of settled) request.resolve()
      return settled.length > 0
    },
    close() {
      session?.router.dispose()
      session = null
      if (pending.length === 0) return
      const error = new BridgeError({
        code: 'internal',
        message: 'The session ended before the route rendered',
      })
      for (const { reject } of pending) reject(error)
      pending = []
    },
  }
}
