'use client'

import { type ReactNode, useEffect, useMemo, useState } from 'react'

import type { Configure } from '#protocol'
import type { BridgeTransport } from '#transport'

import { pageDescriptor } from '#version.js'

import { BridgeContext } from './bridge-context.js'
import { createBridgeRuntime, type Hello } from './bridge-runtime.js'

export interface BridgeSessionProps {
  /** The channel to the native app, read on mount. */
  transport: BridgeTransport
  /** What the page shows, announced in `hello`. */
  surface: Hello['surface']
  /** Rendered once native has answered `hello` with its configuration. */
  children: ReactNode
}

function reportBridgeError(error: unknown) {
  console.error('native bridge:', error)
}

function helloFor(surface: Hello['surface']): Hello {
  const { protocol, capabilities, presets } = pageDescriptor()
  return { protocol: protocol.max, capabilities, surface, presets }
}

/**
 * Opens a session with the native app: answers its messages, says `hello`
 * and renders its children with native's configuration once it answered.
 */
export function BridgeSession({
  transport,
  surface,
  children,
}: BridgeSessionProps) {
  const [runtime] = useState(() =>
    createBridgeRuntime(transport, { onError: reportBridgeError }),
  )
  const [configure, setConfigure] = useState<Configure | null>(null)
  useEffect(() => {
    runtime.open(helloFor(surface), setConfigure).catch(reportBridgeError)
    return () => runtime.close()
  }, [runtime, surface])
  const value = useMemo(
    () => configure && { runtime, configure },
    [runtime, configure],
  )
  return value ? <BridgeContext value={value}>{children}</BridgeContext> : null
}
