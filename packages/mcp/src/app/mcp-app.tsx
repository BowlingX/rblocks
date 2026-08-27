'use client'

import { type PropsWithChildren, useMemo } from 'react'

import {
  LanguageProviderBase,
  type LoadMessages,
  appLocaleOf,
} from '@rblocks/core/app/intl'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { RouterProvider } from 'react-router/dom'

import { HostProvider, useHost } from './bridge/host-provider.js'
import { AppConfigProvider, type McpAppConfig } from './config-context.js'
import { createLoadMessages } from './intl/load-messages.js'
import { createAppRouter } from './routes.js'

export type McpAppProps = McpAppConfig['renderer'] & {
  /** Editor URL for the standalone hint, e.g. `/editor`. */
  editorUrl: string
  /** Loads the host app's message catalogs, merged under the preview's own; same contract as `Main`. */
  loadMessages?: LoadMessages
}

/** Theme and locale follow what the MCP host reports; without a host the system and browser decide. */
function HostAdapted({
  loadMessages,
  children,
}: PropsWithChildren<{ loadMessages?: LoadMessages }>) {
  const { hostContext } = useHost()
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

function useConfig(
  renderer: McpAppConfig['renderer'],
  editorUrl: string,
): McpAppConfig {
  return useMemo(() => ({ renderer, editorUrl }), [renderer, editorUrl])
}

/**
 * The MCP Apps preview page: mount it on a route of the host app, and pass
 * its URL as `app.url` to `createMcpEndpoints`. Renders documents and
 * components the MCP host asks for, using the site's own registry and resolvers.
 */
export function McpApp({
  loadMessages,
  editorUrl,
  registry,
  resolve,
  resolveDocumentHref,
}: McpAppProps) {
  const router = useMemo(() => createAppRouter(), [])
  const renderer = useMemo(
    () => ({ registry, resolve, resolveDocumentHref }),
    [registry, resolve, resolveDocumentHref],
  )
  const config = useConfig(renderer, editorUrl)
  return (
    <AppConfigProvider value={config}>
      <HostProvider>
        <HostAdapted loadMessages={loadMessages}>
          <RouterProvider router={router} />
        </HostAdapted>
      </HostProvider>
    </AppConfigProvider>
  )
}
