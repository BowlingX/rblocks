'use client'

import {
  createContext,
  createElement,
  Fragment,
  type ReactNode,
  use,
  useEffect,
} from 'react'

import type { Capability, Configure } from '#protocol'

import type { BridgeRuntime } from './bridge-runtime.js'
import type { RouteRequests } from './route-requests.js'

export interface BridgeSessionValue {
  runtime: BridgeRuntime
  /** Native's `route.open` requests; null unless the session is `navigable`. */
  routes: RouteRequests | null
  /** Native's current configuration; null until native answered `hello`. */
  configure: Configure | null
  /** Undefined for a site from left to right. */
  direction: 'rtl' | undefined
}

export const BridgeContext = createContext<BridgeSessionValue | null>(null)

function useSession() {
  const value = use(BridgeContext)
  if (!value) throw new Error('The native bridge needs a BridgeSession')
  return value
}

/** The page's end of the session the nearest `BridgeSession` opened; what it reports waits for native's answer to `hello`. */
export function useBridgeRuntime() {
  return useSession().runtime
}

/** Native's `route.open` requests, for the routes to open; null unless the session is `navigable`. */
export function useRouteRequests() {
  return useSession().routes
}

/** Native's configuration; null until native answered `hello`. */
export function useBridgeConfiguration() {
  return useSession().configure
}

/** Whatever native's language is; undefined for a site from left to right. */
export function useSiteDirection() {
  return useSession().direction
}

/** Whether native announced `capability` in its configuration, so the page streams what belongs to it; false until native answered `hello`. */
export function useNativeCapability(capability: Capability) {
  return useSession().configure?.capabilities.includes(capability) ?? false
}

/** The session with native and its configuration, inside `Configured`. */
export function useBridge() {
  const { runtime, configure } = useSession()
  if (!configure) throw new Error('useBridge must be used within Configured')
  return { runtime, configure }
}

/** Renders `children` once native has answered `hello` with its configuration, and says the page mounted their handlers as long as it renders them. */
export function Configured({ children }: { children: ReactNode }) {
  const { runtime, configure } = useSession()
  if (!configure) return null
  return createElement(
    Fragment,
    null,
    children,
    createElement(HandlersMounted, { runtime }),
  )
}

/** Commits with `Configured`'s children in their Suspense boundary; its effect runs after theirs registered the handlers. */
function HandlersMounted({ runtime }: { runtime: BridgeRuntime }) {
  useEffect(() => runtime.mounted(), [runtime])
  return null
}
