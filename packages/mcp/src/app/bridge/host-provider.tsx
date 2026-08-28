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

import { useAppConfig } from '../config-context.js'
import { type HostBridge, createHostBridge } from './host-bridge.js'
import { type AppTransport, useConnectedApp } from './use-connected-app.js'
import { verifyHost } from './verify-host.js'

export type HostStatus =
  | 'standalone'
  | 'connecting'
  | 'ready'
  | 'failed'
  | 'unverified'

/** What the app can do with the host; changes only on connect. */
interface HostLink {
  status: HostStatus
  bridge: HostBridge | null
  /** Available as soon as the handshake is done, so every state can size itself. */
  reportSize: HostBridge['reportSize']
  requestDisplayMode: (mode: DisplayMode) => Promise<void>
}

/** What the host tells the app; changes on every notification. */
interface HostSignals {
  hostContext: HostContext
  toolResult: ToolResultParams | null
}

const noop = () => Promise.resolve()

const STANDALONE_LINK: HostLink = {
  status: 'standalone',
  bridge: null,
  reportSize: () => {},
  requestDisplayMode: noop,
}

const NO_SIGNALS: HostSignals = { hostContext: {}, toolResult: null }

const HostLinkContext = createContext<HostLink>(STANDALONE_LINK)

const HostSignalsContext = createContext<HostSignals>(NO_SIGNALS)

export function useHostLink() {
  return use(HostLinkContext)
}

export function useHostSignals() {
  return use(HostSignalsContext)
}

/** Decided after hydration, so server and client render the same first frame. */
function useStandalone() {
  const [standalone, setStandalone] = useState<boolean | null>(null)
  useEffect(() => {
    setStandalone(window.parent === window)
  }, [])
  return standalone
}

/** Runs once the handshake is done; the bridge stays hidden until the app origin accepts the nonce. */
function useVerification(bridge: HostBridge, connected: boolean) {
  const { verifyUrl } = useAppConfig()
  const [verified, setVerified] = useState<boolean | null>(null)
  useEffect(() => {
    if (!connected) return
    let cancelled = false
    const run = async () => {
      const ok = await verifyHost(bridge, verifyUrl)
      if (!cancelled) setVerified(ok)
    }
    void run()
    return () => {
      cancelled = true
    }
  }, [bridge, connected, verifyUrl])
  return verified
}

/** `verified` stays null until the handshake is done, so it covers the connecting phase too. */
function hostStatus(failed: boolean, verified: boolean | null): HostStatus {
  if (failed) return 'failed'
  if (verified === null) return 'connecting'
  return verified ? 'ready' : 'unverified'
}

function useHostState(transport?: AppTransport) {
  const [toolResult, setToolResult] = useState<ToolResultParams | null>(null)
  const [hostContext, setHostContext] = useState<HostContext>({})
  const onAppCreated = useCallback((app: App) => {
    app.ontoolresult = (params: ToolResultParams) => setToolResult(params)
    app.onhostcontextchanged = (changed: HostContext) =>
      setHostContext((previous) => ({ ...previous, ...changed }))
    app.onteardown = () => ({})
  }, [])
  const { app, connected, failed } = useConnectedApp(onAppCreated, transport)

  useEffect(() => {
    if (!connected) return
    const initial = app.getHostContext() as HostContext | undefined
    setHostContext((previous) => ({ ...initial, ...previous }))
  }, [app, connected])

  const bridge = useMemo(() => createHostBridge(app), [app])
  const verified = useVerification(bridge, connected)
  const requestDisplayMode = useCallback(
    async (mode: DisplayMode) => {
      const displayMode = await bridge.requestDisplayMode(mode)
      setHostContext((previous) => ({ ...previous, displayMode }))
    },
    [bridge],
  )

  const reportSize = useCallback<HostBridge['reportSize']>(
    (size) => {
      if (connected) bridge.reportSize(size)
    },
    [bridge, connected],
  )

  const status = hostStatus(failed, verified)
  const link = useMemo<HostLink>(
    () => ({
      status,
      bridge: status === 'ready' ? bridge : null,
      reportSize,
      requestDisplayMode,
    }),
    [status, bridge, reportSize, requestDisplayMode],
  )
  const signals = useMemo<HostSignals>(
    () => ({ hostContext, toolResult }),
    [hostContext, toolResult],
  )
  return { link, signals }
}

interface HostProviderProps {
  transport?: AppTransport
}

function ConnectedHost({
  transport,
  children,
}: PropsWithChildren<HostProviderProps>) {
  const { link, signals } = useHostState(transport)
  return (
    <HostLinkContext value={link}>
      <HostSignalsContext value={signals}>{children}</HostSignalsContext>
    </HostLinkContext>
  )
}

/** Connects to the MCP host through the relay shell; renders as standalone when opened directly. */
export function HostProvider({
  transport,
  children,
}: PropsWithChildren<HostProviderProps>) {
  const standalone = useStandalone()
  if (transport) {
    return <ConnectedHost transport={transport}>{children}</ConnectedHost>
  }
  if (standalone === null) return null
  if (standalone) {
    return <HostLinkContext value={STANDALONE_LINK}>{children}</HostLinkContext>
  }
  return <ConnectedHost>{children}</ConnectedHost>
}
