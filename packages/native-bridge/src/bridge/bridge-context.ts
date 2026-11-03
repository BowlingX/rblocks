'use client'

import { createContext, use } from 'react'

import type { Configure } from '#protocol'

import type { BridgeRuntime } from './bridge-runtime.js'

export interface BridgeSessionValue {
  runtime: BridgeRuntime
  /** Native's current configuration. */
  configure: Configure
}

export const BridgeContext = createContext<BridgeSessionValue | null>(null)

/** The session with the native app opened by the nearest `BridgeSession`. */
export function useBridge() {
  const value = use(BridgeContext)
  if (!value) throw new Error('useBridge must be used within BridgeSession')
  return value
}
