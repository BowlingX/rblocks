'use client'

import { type ReactNode, useEffect, useMemo, useState } from 'react'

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

function reportBridgeError(error: unknown) {
  console.error('native bridge:', error)
}

function helloFor(surface: Hello['surface'], options: PageOptions): Hello {
  const { protocol, capabilities, presets, locales } = pageDescriptor(options)
  return { protocol: protocol.max, capabilities, surface, presets, locales }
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
  const [configure, setConfigure] = useState<Configure | null>(null)
  useEffect(() => () => routes.close(), [routes])
  useEffect(() => {
    const stopRoutes =
      navigable && handleRouteRequests(runtime, routes, surface)
    const stop = runtime.open(setConfigure)
    return () => {
      if (stopRoutes) stopRoutes()
      stop()
    }
  }, [runtime, routes, surface, navigable])
  const value = useMemo(
    () => ({
      runtime,
      surface,
      routes: navigable ? routes : null,
      configure,
    }),
    [runtime, surface, navigable, routes, configure],
  )
  return (
    <BridgeContext value={value}>
      <LiveSymbols>{children}</LiveSymbols>
    </BridgeContext>
  )
}
