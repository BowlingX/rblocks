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

  function takeUpTo(opening: number) {
    const taken = pending.filter((request) => request.opening <= opening)
    pending = pending.filter((request) => request.opening > opening)
    return taken
  }

  function refuseUpTo(opening: number, error: unknown) {
    for (const { reject } of takeUpTo(opening)) reject(error)
  }

  function show(request: Request) {
    session
      ?.navigate(request.route, request.opening)
      .catch((error: unknown) => refuseUpTo(request.opening, error))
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
      const settled = takeUpTo(opening)
      for (const { resolve } of settled) resolve()
      return settled.length > 0
    },
    close() {
      session?.router.dispose()
      session = null
      refuseUpTo(
        opened,
        new BridgeError({
          code: 'internal',
          message: 'The session ended before the route rendered',
        }),
      )
    },
  }
}
