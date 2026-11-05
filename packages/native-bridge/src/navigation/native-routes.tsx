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
  useSyncExternalStore,
} from 'react'

import { createBrowserRouter, type DataRouter, useLocation } from 'react-router'
import { RouterProvider } from 'react-router/dom'

import type { RouteRequests, SessionRouter } from '#bridge/route-requests.js'

import { useBridgeRuntime, useRouteRequests } from '#bridge'
import { DocumentStatusReporter } from '#surfaces/document-status.jsx'
import { FAILED_SESSION, NO_HISTORY } from '#surfaces/session-status.js'

import {
  type NativeRouteParams,
  readRouteParams,
  routeOf,
  routeSearch,
} from './route-params.js'

const OPENING = 'nativeRouteOpening'

type RenderRoute = (params: NativeRouteParams) => ReactNode

const RenderContext = createContext<RenderRoute | null>(null)

function useRender() {
  const render = use(RenderContext)
  if (!render) throw new Error('A native route renders inside NativeRoutes')
  return render
}

function openingOf(state: unknown): number {
  if (typeof state !== 'object' || state === null) return 0
  const opening: unknown = Reflect.get(state, OPENING)
  return typeof opening === 'number' ? opening : 0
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
    if (routes?.rendered(openingOf(state))) {
      runtime.emit('route.opened', routeOf(params))
    }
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

function createSessionRouter(): SessionRouter {
  window.history.replaceState(null, '')
  const router = createNativeRouter()
  return {
    router,
    navigate(route, opening) {
      const { pathname, search } = router.state.location
      return router.navigate(
        { pathname, search: routeSearch(search, route) },
        { replace: true, state: { [OPENING]: opening } },
      )
    },
  }
}

function useSessionRouter(routes: RouteRequests) {
  const router = useSyncExternalStore(
    routes.subscribe,
    routes.router,
    routes.router,
  )
  useEffect(() => {
    if (!router) routes.serve(createSessionRouter)
  }, [routes, router])
  return router
}

function useOwnRouter() {
  const [router, setRouter] = useState<DataRouter | null>(null)
  useEffect(() => {
    const own = createNativeRouter()
    setRouter(own)
    return () => own.dispose()
  }, [])
  return router
}

function Routes({
  router,
  render,
}: {
  router: DataRouter | null
  render: RenderRoute
}) {
  if (!router) return null
  return (
    <RenderContext value={render}>
      <RouterProvider router={router} />
    </RenderContext>
  )
}

function SessionRoutes({
  routes,
  render,
}: {
  routes: RouteRequests
  render: RenderRoute
}) {
  return <Routes router={useSessionRouter(routes)} render={render} />
}

function OwnRoutes({ render }: { render: RenderRoute }) {
  return <Routes router={useOwnRouter()} render={render} />
}

/** Renders the route the URL names; inside a `navigable` `BridgeSession` it opens native's `route.open` in place and posts `route.opened` once that route rendered. */
export function NativeRoutes({ children }: { children: RenderRoute }) {
  const routes = useRouteRequests()
  if (routes) return <SessionRoutes routes={routes} render={children} />
  return <OwnRoutes render={children} />
}
