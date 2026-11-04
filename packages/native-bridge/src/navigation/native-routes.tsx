'use client'

import {
  createContext,
  Fragment,
  type ReactNode,
  Suspense,
  use,
  useEffect,
  useMemo,
  useState,
} from 'react'

import {
  createBrowserRouter,
  type DataRouter,
  useLocation,
  useRouteError,
} from 'react-router'
import { RouterProvider } from 'react-router/dom'

import type { Hello } from '#bridge/bridge-runtime.js'
import type { RouteOpen } from '#protocol'

import { useBridgeRuntime, useBridgeSurface, useRouteRequests } from '#bridge'
import { BridgeError } from '#transport'

import { createRouteOpener, type RouteOpener } from './route-opener.js'
import {
  type NativeRouteParams,
  readRouteParams,
  routeOf,
  routeSearch,
  routeSurface,
} from './route-params.js'

type RenderRoute = (params: NativeRouteParams) => ReactNode

interface Routing {
  router: DataRouter
  opener: RouteOpener
}

interface RoutesValue {
  opener: RouteOpener
  render: RenderRoute
}

const RoutesContext = createContext<RoutesValue | null>(null)

function useRoutes() {
  const routes = use(RoutesContext)
  if (!routes) throw new Error('A native route renders inside NativeRoutes')
  return routes
}

function RouteRendered({
  state,
  params,
}: {
  state: unknown
  params: NativeRouteParams
}) {
  const { opener } = useRoutes()
  const runtime = useBridgeRuntime()
  useEffect(() => {
    if (opener.rendered(state)) runtime.emit('route.opened', routeOf(params))
  }, [opener, runtime, state, params])
  return null
}

function NativeRoute() {
  const { render } = useRoutes()
  const { key, search, state } = useLocation()
  const params = useMemo(() => readRouteParams(search), [search])
  return (
    <Fragment key={key}>
      <Suspense fallback={null}>
        <RouteRendered state={state} params={params} />
        {render(params)}
      </Suspense>
    </Fragment>
  )
}

function RouteError(): never {
  throw useRouteError()
}

function createNativeRouter() {
  return createBrowserRouter([
    { path: '*', Component: NativeRoute, ErrorBoundary: RouteError },
  ])
}

function routeOpening({ router, opener }: Routing, surface: Hello['surface']) {
  return async (route: RouteOpen) => {
    if (routeSurface(route) !== surface) {
      throw new BridgeError({
        code: 'rejected',
        message: `A ${surface} page opens ${surface} routes only`,
      })
    }
    const { pathname, search } = router.state.location
    await opener.open((state) =>
      router.navigate(
        { pathname, search: routeSearch(search, route) },
        { replace: true, state },
      ),
    )
  }
}

/** The router and opener of a mounted `NativeRoutes`, serving the session's `route.open` requests; both stop as it unmounts. */
function useRouting() {
  const routes = useRouteRequests()
  const surface = useBridgeSurface()
  const [routing, setRouting] = useState<Routing | null>(null)
  useEffect(() => {
    const started = {
      router: createNativeRouter(),
      opener: createRouteOpener(),
    }
    setRouting(started)
    const stopServing = routes?.serve(routeOpening(started, surface))
    return () => {
      stopServing?.()
      started.opener.abandon()
      started.router.dispose()
    }
  }, [routes, surface])
  return routing
}

/**
 * The routes of the native page, kept in its URL: renders the route the URL
 * names and, inside a `navigable` `BridgeSession`, opens native's
 * `route.open` in place, replacing the route's parameters of the URL and
 * keeping the others, such as `group`. Each route renders anew, so the
 * previous one stops reporting; a route that `route.open` opened posts
 * `route.opened` before anything else once it rendered past its suspense,
 * and the page answers then. Rejects routes of another surface than the
 * session's, and openings whose routes unmount before they rendered.
 */
export function NativeRoutes({ children }: { children: RenderRoute }) {
  const routing = useRouting()
  const routes = useMemo(
    () => routing && { opener: routing.opener, render: children },
    [routing, children],
  )
  if (!routing || !routes) return null
  return (
    <RoutesContext value={routes}>
      <RouterProvider router={routing.router} />
    </RoutesContext>
  )
}
