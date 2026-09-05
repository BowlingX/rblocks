'use client'

import { useMemo } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'

import { McpApp as McpAppShell } from '@rblocks/mcp/app'

import type { McpAppProps } from '../pages/app-page.js'

import { documentHrefResolver } from '../routing.js'
import { type ClientOptions } from './editor.js'

export function McpApp<TSchemas extends SchemaRegistry>({
  resolve,
  editorPath,
  homeSlug,
  verifyUrl,
  componentRegistry,
  resolveDocumentHref,
  loadMessages,
}: McpAppProps & ClientOptions<TSchemas>) {
  const hrefResolver = useMemo(
    () => resolveDocumentHref ?? documentHrefResolver(homeSlug),
    [resolveDocumentHref, homeSlug],
  )
  return (
    <McpAppShell
      registry={componentRegistry}
      resolve={resolve}
      resolveDocumentHref={hrefResolver}
      editorUrl={editorPath}
      verifyUrl={verifyUrl}
      loadMessages={loadMessages}
    />
  )
}
