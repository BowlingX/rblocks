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

import type { NativeMessages } from '#protocol'

import { useBridgeHandlers, useBridgeRuntime, useBridgeSurface } from '#bridge'
import { BridgeError, type MessageHandlers } from '#transport'

import { createRouteOpener, type RouteOpener } from './route-opener.js'
import {
  type NativeRouteParams,
  readRouteParams,
  routeOf,
  routeSearch,
  routeSurface,
} from './route-params.js'

type RenderRoute = (params: NativeRouteParams) => ReactNode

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
      <RouteRendered state={state} params={params} />
      <Suspense fallback={null}>{render(params)}</Suspense>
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

function useRouteOpen(router: DataRouter, opener: RouteOpener) {
  const surface = useBridgeSurface()
  const handlers = useMemo<MessageHandlers<NativeMessages>>(
    () => ({
      'route.open': async (route) => {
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
        return {}
      },
    }),
    [router, opener, surface],
  )
  useBridgeHandlers(handlers)
}

/**
 * The routes of the native page, kept in its URL: renders the route the URL
 * names and opens native's `route.open` in place, replacing the route's
 * parameters of the URL and keeping the others, such as `group`. Each route
 * renders anew, so the previous one stops reporting; a route that `route.open`
 * opened posts `route.opened` before anything else, and the page answers once
 * it rendered. Rejects routes of another surface than the session's. Renders
 * inside a `navigable` `BridgeSession`.
 */
export function NativeRoutes({ children }: { children: RenderRoute }) {
  const [router] = useState(createNativeRouter)
  const [opener] = useState(createRouteOpener)
  useRouteOpen(router, opener)
  const routes = useMemo(
    () => ({ opener, render: children }),
    [opener, children],
  )
  return (
    <RoutesContext value={routes}>
      <RouterProvider router={router} />
    </RoutesContext>
  )
}
