'use client'

import { type PropsWithChildren, useMemo } from 'react'

import {
  LanguageProviderBase,
  type LoadMessages,
  appLocaleOf,
} from '@rblocks/core/app/intl'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { RouterProvider } from 'react-router/dom'

import { MCP_APP_VERIFY_PATH } from '#tools/render/app-options.js'

import type { AppTransport } from './bridge/use-connected-app.js'

import { HostProvider, useHostSignals } from './bridge/host-provider.js'
import { AppConfigProvider, type McpAppConfig } from './config-context.js'
import { createLoadMessages } from './intl/load-messages.js'
import { createAppRouter } from './routes.js'

export type McpAppProps = McpAppConfig['renderer'] & {
  /** Editor URL for the standalone hint, e.g. `/editor`. */
  editorUrl: string
  /** Loads the host app's message catalogs, merged under the preview's own; same contract as `Main`. */
  loadMessages?: LoadMessages
  /** Where `createMcpAppVerifyHandler` is mounted; defaults to `MCP_APP_VERIFY_PATH`. */
  verifyUrl?: string
  /** Read on mount: replaces the postMessage link to the parent window for hosts that embed the app without a frame. */
  transport?: AppTransport
}

/** Theme and locale follow what the MCP host reports; without a host the system and browser decide. */
function HostAdapted({
  loadMessages,
  children,
}: PropsWithChildren<{ loadMessages?: LoadMessages }>) {
  const { hostContext } = useHostSignals()
  const load = useMemo(() => createLoadMessages(loadMessages), [loadMessages])
  return (
    <ThemeProvider theme={hostContext.theme}>
      <LanguageProviderBase
        loadMessages={load}
        locale={hostContext.locale ? appLocaleOf(hostContext.locale) : null}
      >
        {children}
      </LanguageProviderBase>
    </ThemeProvider>
  )
}

/**
 * The MCP Apps preview page: mount it on a route of the host app, and pass
 * its URL as `app.url` to `createMcpEndpoints`. Renders documents and
 * components the MCP host asks for, using the site's own registry and resolvers.
 */
export function McpApp({
  loadMessages,
  verifyUrl = MCP_APP_VERIFY_PATH,
  transport,
  editorUrl,
  registry,
  resolve,
  resolveDocumentHref,
}: McpAppProps) {
  const router = useMemo(() => createAppRouter(), [])
  const config = useMemo<McpAppConfig>(
    () => ({
      renderer: { registry, resolve, resolveDocumentHref },
      editorUrl,
      verifyUrl,
    }),
    [registry, resolve, resolveDocumentHref, editorUrl, verifyUrl],
  )
  return (
    <AppConfigProvider value={config}>
      <HostProvider transport={transport}>
        <HostAdapted loadMessages={loadMessages}>
          <RouterProvider router={router} />
        </HostAdapted>
      </HostProvider>
    </AppConfigProvider>
  )
}
