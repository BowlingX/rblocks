import type { DataRouter } from 'react-router'

import type { RouteOpen } from '#protocol'

import { BridgeError } from '#transport'

const NO_ROUTES_TIMEOUT_MS = 5000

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
  subscribe(onChange: () => void): () => void
  router(): DataRouter | null
  serve(create: () => SessionRouter): void
  rendered(opening: number): boolean
  close(): void
}

const noRoutesError = () =>
  new BridgeError({
    code: 'rejected',
    message: 'The page shows no routes to open the route in',
  })

const sessionEndedError = () =>
  new BridgeError({
    code: 'internal',
    message: 'The session ended before the route rendered',
  })

function createOpenings() {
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
  return {
    add(route: RouteOpen) {
      opened += 1
      const { promise, resolve, reject } = Promise.withResolvers<void>()
      const request = { opening: opened, route, resolve, reject }
      pending.push(request)
      return { request, promise }
    },
    latest: () => pending.at(-1),
    waiting: () => pending.length > 0,
    takeUpTo,
    refuseUpTo,
    refuseAll: (error: unknown) => refuseUpTo(opened, error),
  }
}

function refusalTimer(refuse: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return (waiting: boolean) => {
    if (!waiting) {
      clearTimeout(timer)
      timer = undefined
      return
    }
    timer ??= setTimeout(() => {
      timer = undefined
      refuse()
    }, NO_ROUTES_TIMEOUT_MS)
  }
}

export function createRouteRequests(): RouteRequests {
  let session: SessionRouter | null = null
  const openings = createOpenings()
  const subscribers = new Set<() => void>()
  const refuseWithoutRoutes = refusalTimer(() =>
    openings.refuseAll(noRoutesError()),
  )

  function awaitRoutes() {
    refuseWithoutRoutes(subscribers.size === 0 && openings.waiting())
  }

  function show(request: Request) {
    session
      ?.navigate(request.route, request.opening)
      .catch((error: unknown) => openings.refuseUpTo(request.opening, error))
  }

  function notify() {
    for (const onChange of subscribers) onChange()
  }

  return {
    open(route) {
      const { request, promise } = openings.add(route)
      show(request)
      awaitRoutes()
      return promise
    },
    subscribe(onChange) {
      subscribers.add(onChange)
      awaitRoutes()
      return () => {
        subscribers.delete(onChange)
        awaitRoutes()
      }
    },
    router: () => session?.router ?? null,
    serve(create) {
      if (session) return
      session = create()
      const latest = openings.latest()
      if (latest) show(latest)
      notify()
    },
    rendered(opening) {
      const settled = openings.takeUpTo(opening)
      for (const { resolve } of settled) resolve()
      awaitRoutes()
      return settled.length > 0
    },
    close() {
      session?.router.dispose()
      session = null
      openings.refuseAll(sessionEndedError())
      awaitRoutes()
      notify()
    },
  }
}
