'use client'

import { type ReactNode, useEffect, useMemo, useState } from 'react'

import type { Configure } from '#protocol'
import type { BridgeTransport } from '#transport'

import { type PageOptions, pageDescriptor } from '#version.js'

import { BridgeContext } from './bridge-context.js'
import {
  type BridgeRuntime,
  createBridgeRuntime,
  type Hello,
} from './bridge-runtime.js'
import { createRouteRequests, type RouteRequests } from './route-requests.js'

export interface BridgeSessionProps {
  /** The channel to the native app, read on mount. */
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

function handleRouteRequests(runtime: BridgeRuntime, routes: RouteRequests) {
  return runtime.handle({
    'route.open': async (route) => {
      await routes.open(route)
      return {}
    },
  })
}

/**
 * Opens a session with the native app: answers its messages, says `hello`
 * once, also when its effects mount again, and follows native's
 * configuration. Renders its children right away, so the page signs in and
 * connects meanwhile; what they report waits for native's answer. A
 * `navigable` session takes `route.open` from the start and holds it until
 * its `NativeRoutes` mounted.
 */
export function BridgeSession({
  transport,
  surface,
  navigable = false,
  children,
}: BridgeSessionProps) {
  const [runtime] = useState(() =>
    createBridgeRuntime(transport, { onError: reportBridgeError }),
  )
  const [routes] = useState(createRouteRequests)
  const [configure, setConfigure] = useState<Configure | null>(null)
  useEffect(() => {
    const stopRoutes = navigable && handleRouteRequests(runtime, routes)
    const stop = runtime.open(helloFor(surface, { navigable }), setConfigure)
    return () => {
      if (stopRoutes) stopRoutes()
      routes.close()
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
  return <BridgeContext value={value}>{children}</BridgeContext>
}
