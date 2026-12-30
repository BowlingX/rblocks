'use client'

import { type ReactNode, useEffect, useMemo, useState } from 'react'

import { isEqual, mapValues } from 'es-toolkit'

import type { Configure } from '#protocol'

import { routeSurface } from '#navigation/route-params.js'
import { BridgeError, type BridgeTransport } from '#transport'
import { type PageOptions, pageDescriptor } from '#version.js'

import { BridgeContext } from './bridge-context.js'
import {
  type BridgeRuntime,
  createBridgeRuntime,
  type Hello,
} from './bridge-runtime.js'
import { LiveSymbols } from './live-symbols.js'
import { createRouteRequests, type RouteRequests } from './route-requests.js'

export interface BridgeSessionProps {
  /** The channel to the native app. */
  transport: BridgeTransport
  /** What the page shows, announced in `hello`. */
  surface: Hello['surface']
  /** Announces `navigation` in `hello`, for a page whose `NativeRoutes` open native's `route.open` in place. */
  navigable?: boolean
  /** Rendered right away; what needs native's configuration renders inside `Configured`. */
  children: ReactNode
}

/** `next` with the values of `previous` that did not change, so effects on one value run only when it does. */
function keepingEqual(previous: Configure | null, next: Configure) {
  if (!previous) return next
  return mapValues(next, (value, key) =>
    isEqual(previous[key], value) ? previous[key] : value,
  ) as Configure
}

function reportBridgeError(error: unknown) {
  console.error('native bridge:', error)
}

function helloFor(surface: Hello['surface'], options: PageOptions): Hello {
  const { protocol, capabilities, presets, locales } = pageDescriptor(options)
  return { protocol: protocol.max, capabilities, surface, presets, locales }
}

function siteDirection() {
  const { direction } = getComputedStyle(document.body)
  return direction === 'rtl' ? ('rtl' as const) : undefined
}

function handleRouteRequests(
  runtime: BridgeRuntime,
  routes: RouteRequests,
  surface: Hello['surface'],
) {
  return runtime.handle({
    'route.open': async (route) => {
      if (routeSurface(route) !== surface) {
        throw new BridgeError({
          code: 'rejected',
          message: `A ${surface} page opens ${surface} routes only`,
        })
      }
      runtime.routeOpening()
      await routes.open(route)
      return {}
    },
  })
}

/** Opens a session with the native app: says `hello`, answers its messages and follows native's configuration. */
export function BridgeSession({
  transport,
  surface,
  navigable = false,
  children,
}: BridgeSessionProps) {
  const runtime = useMemo(
    () =>
      createBridgeRuntime(transport, helloFor(surface, { navigable }), {
        onError: reportBridgeError,
      }),
    [transport, surface, navigable],
  )
  const [routes] = useState(createRouteRequests)
  // The page's language sets its own direction on the document.
  const [direction] = useState(siteDirection)
  const [configure, setConfigure] = useState<Configure | null>(null)
  useEffect(() => () => routes.close(), [routes])
  useEffect(() => {
    const stopRoutes =
      navigable && handleRouteRequests(runtime, routes, surface)
    const stop = runtime.open((next) =>
      setConfigure((previous) => keepingEqual(previous, next)),
    )
    return () => {
      if (stopRoutes) stopRoutes()
      stop()
    }
  }, [runtime, routes, surface, navigable])
  const value = useMemo(
    () => ({
      runtime,
      routes: navigable ? routes : null,
      configure,
      direction,
    }),
    [runtime, navigable, routes, configure, direction],
  )
  return (
    <BridgeContext value={value}>
      <LiveSymbols>{children}</LiveSymbols>
    </BridgeContext>
  )
}
