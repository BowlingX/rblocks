'use client'

import { useEffect, useState } from 'react'

import { App } from '@modelcontextprotocol/ext-apps'

import packageJson from '../../../package.json' with { type: 'json' }

const connecting = new WeakSet<App>()

/** One App per mount; the handshake runs once even under Strict Mode's double effects. */
export function useConnectedApp(onAppCreated: (app: App) => void) {
  const [app] = useState(() => {
    const created = new App(
      { name: packageJson.name, version: packageJson.version },
      {},
      { autoResize: false },
    )
    onAppCreated(created)
    return created
  })
  const [connected, setConnected] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (connecting.has(app)) return
    connecting.add(app)
    app.connect().then(
      () => setConnected(true),
      (error: unknown) => {
        console.error('[mcp-app] host handshake failed:', error)
        setFailed(true)
      },
    )
  }, [app])

  return { app, connected, failed }
}
