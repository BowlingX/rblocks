'use client'

import {
  type PropsWithChildren,
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react'

import type { App } from '@modelcontextprotocol/ext-apps'

import type {
  DisplayMode,
  HostContext,
  ToolResultParams,
} from './host-types.js'

import { type HostBridge, createHostBridge } from './host-bridge.js'
import { useConnectedApp } from './use-connected-app.js'

type HostStatus = 'standalone' | 'connecting' | 'ready' | 'failed'

interface HostState {
  status: HostStatus
  bridge: HostBridge | null
  hostContext: HostContext
  toolResult: ToolResultParams | null
  requestDisplayMode: (mode: DisplayMode) => Promise<void>
}

const noop = () => Promise.resolve()

const STANDALONE: HostState = {
  status: 'standalone',
  bridge: null,
  hostContext: {},
  toolResult: null,
  requestDisplayMode: noop,
}

const HostStateContext = createContext<HostState>(STANDALONE)

export function useHost() {
  return use(HostStateContext)
}

/** Decided after hydration, so server and client render the same first frame. */
function useStandalone() {
  const [standalone, setStandalone] = useState<boolean | null>(null)
  useEffect(() => {
    setStandalone(window.parent === window)
  }, [])
  return standalone
}

function hostStatus(connected: boolean, failed: boolean): HostStatus {
  if (failed) return 'failed'
  return connected ? 'ready' : 'connecting'
}

function useHostState(): HostState {
  const [toolResult, setToolResult] = useState<ToolResultParams | null>(null)
  const [hostContext, setHostContext] = useState<HostContext>({})
  const onAppCreated = useCallback((app: App) => {
    app.ontoolresult = (params: ToolResultParams) => setToolResult(params)
    app.onhostcontextchanged = (changed: HostContext) =>
      setHostContext((previous) => ({ ...previous, ...changed }))
    app.onteardown = () => ({})
  }, [])
  const { app, connected, failed } = useConnectedApp(onAppCreated)

  useEffect(() => {
    if (!connected) return
    const initial = app.getHostContext() as HostContext | undefined
    setHostContext((previous) => ({ ...initial, ...previous }))
  }, [app, connected])

  const bridge = useMemo(() => createHostBridge(app), [app])
  const requestDisplayMode = useCallback(
    async (mode: DisplayMode) => {
      const displayMode = await bridge.requestDisplayMode(mode)
      setHostContext((previous) => ({ ...previous, displayMode }))
    },
    [bridge],
  )

  return useMemo(
    () => ({
      status: hostStatus(connected, failed),
      bridge: connected ? bridge : null,
      hostContext,
      toolResult,
      requestDisplayMode,
    }),
    [connected, failed, bridge, hostContext, toolResult, requestDisplayMode],
  )
}

function ConnectedHost({ children }: PropsWithChildren) {
  const state = useHostState()
  return <HostStateContext value={state}>{children}</HostStateContext>
}

/** Connects to the MCP host through the relay shell; renders as standalone when opened directly. */
export function HostProvider({ children }: PropsWithChildren) {
  const standalone = useStandalone()
  if (standalone === null) return null
  if (standalone) {
    return <HostStateContext value={STANDALONE}>{children}</HostStateContext>
  }
  return <ConnectedHost>{children}</ConnectedHost>
}
