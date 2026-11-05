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

import { createBrowserRouter, type DataRouter, useLocation } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import type { Hello } from '#bridge/bridge-runtime.js'
import type { RouteOpen } from '#protocol'

import { useBridgeRuntime, useBridgeSurface, useRouteRequests } from '#bridge'
import { DocumentStatusReporter } from '#surfaces/document-status.jsx'
import { FAILED_SESSION, NO_HISTORY } from '#surfaces/session-status.js'
import { BridgeError } from '#transport'

import {
  type NativeRouteParams,
  readRouteParams,
  routeOf,
  routeSearch,
  routeSurface,
} from './route-params.js'

type RenderRoute = (params: NativeRouteParams) => ReactNode

const RenderContext = createContext<RenderRoute | null>(null)

function useRender() {
  const render = use(RenderContext)
  if (!render) throw new Error('A native route renders inside NativeRoutes')
  return render
}

function RouteRendered({
  state,
  params,
}: {
  state: unknown
  params: NativeRouteParams
}) {
  const routes = useRouteRequests()
  const runtime = useBridgeRuntime()
  useEffect(() => {
    if (routes?.rendered(state)) runtime.emit('route.opened', routeOf(params))
  }, [routes, runtime, state, params])
  return null
}

function useLocationRoute() {
  const { key, search, state } = useLocation()
  const params = useMemo(() => readRouteParams(search), [search])
  return { key, state, params }
}

function NativeRoute() {
  const render = useRender()
  const { key, state, params } = useLocationRoute()
  return (
    <Fragment key={key}>
      <Suspense fallback={null}>
        <RouteRendered state={state} params={params} />
        {render(params)}
      </Suspense>
    </Fragment>
  )
}

function RouteFailed() {
  const { state, params } = useLocationRoute()
  return (
    <>
      <RouteRendered state={state} params={params} />
      <DocumentStatusReporter session={FAILED_SESSION} history={NO_HISTORY} />
    </>
  )
}

function createNativeRouter() {
  return createBrowserRouter([
    { path: '*', Component: NativeRoute, ErrorBoundary: RouteFailed },
  ])
}

function routeOpening(router: DataRouter, surface: Hello['surface']) {
  return async (route: RouteOpen, state: object) => {
    if (routeSurface(route) !== surface) {
      throw new BridgeError({
        code: 'rejected',
        message: `A ${surface} page opens ${surface} routes only`,
      })
    }
    const { pathname, search } = router.state.location
    await router.navigate(
      { pathname, search: routeSearch(search, route) },
      { replace: true, state },
    )
  }
}

/** The router of a mounted `NativeRoutes`, serving the session's `route.open` requests until it unmounts. */
function useRouter() {
  const routes = useRouteRequests()
  const surface = useBridgeSurface()
  const [router, setRouter] = useState<DataRouter | null>(null)
  useEffect(() => {
    const started = createNativeRouter()
    setRouter(started)
    const stopServing = routes?.serve(
      routeOpening(started, surface),
      started.state.location.state,
    )
    return () => {
      stopServing?.()
      started.dispose()
    }
  }, [routes, surface])
  return router
}

/**
 * The routes of the native page, kept in its URL: renders the route the URL
 * names and, inside a `navigable` `BridgeSession`, opens native's
 * `route.open` in place, replacing the route's parameters of the URL and
 * keeping the others, such as `group`. Each route renders anew, so the
 * previous one stops reporting; a route that `route.open` opened posts
 * `route.opened` before anything else once it rendered past its suspense,
 * and the page answers then. Rejects routes of another surface than the
 * session's; an opening whose routes unmount before it rendered opens with
 * the routes that mount next, or fails when none mount shortly after. A route
 * that throws reports a `document.status` of `error` in its place, so the
 * page goes on answering native.
 */
export function NativeRoutes({ children }: { children: RenderRoute }) {
  const router = useRouter()
  if (!router) return null
  return (
    <RenderContext value={children}>
      <RouterProvider router={router} />
    </RenderContext>
  )
}
