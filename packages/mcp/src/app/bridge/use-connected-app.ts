'use client'

import { useEffect, useState } from 'react'

import { App } from '@modelcontextprotocol/ext-apps'

import packageJson from '../../../package.json' with { type: 'json' }

const connecting = new WeakSet<App>()

export type AppTransport = NonNullable<Parameters<App['connect']>[0]>

interface ConnectedAppHandlers {
  onAppCreated: (app: App) => void
  onConnected: (app: App) => void
}

export function useConnectedApp(
  { onAppCreated, onConnected }: ConnectedAppHandlers,
  transport?: AppTransport,
) {
  const [link] = useState(() => {
    const app = new App(
      { name: packageJson.name, version: packageJson.version },
      {},
      { autoResize: false },
    )
    onAppCreated(app)
    return { app, transport }
  })
  const { app } = link
  const [connected, setConnected] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (connecting.has(app)) return
    connecting.add(app)
    app
      .connect(link.transport)
      .then(() => onConnected(app))
      .then(
        () => setConnected(true),
        (error: unknown) => {
          console.error('[mcp-app] host handshake failed:', error)
          setFailed(true)
        },
      )
  }, [app, link, onConnected])

  return { app, connected, failed }
}
