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
  /** Rendered right away; what needs native's configuration renders inside `Configured`. */
  children: ReactNode
}

function reportBridgeError(error: unknown) {
  console.error('native bridge:', error)
}

function helloFor(surface: Hello['surface']): Hello {
  const { protocol, capabilities, presets, locales } = pageDescriptor()
  return { protocol: protocol.max, capabilities, surface, presets, locales }
}

/**
 * Opens a session with the native app: answers its messages, says `hello`
 * and follows native's configuration. Renders its children right away, so
 * the page signs in and connects meanwhile; what they report waits for
 * native's answer.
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
  const value = useMemo(() => ({ runtime, configure }), [runtime, configure])
  return <BridgeContext value={value}>{children}</BridgeContext>
}
