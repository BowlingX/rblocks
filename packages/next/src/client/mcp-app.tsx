'use client'

import type { SchemaRegistry } from '@rblocks/core/cms'

import { McpApp as McpAppShell } from '@rblocks/mcp/app'

import type { McpAppProps } from '../pages/app-page.js'

import { type ClientOptions } from './editor.js'

export function McpApp<TSchemas extends SchemaRegistry>({
  resolve,
  editorPath,
  verifyUrl,
  componentRegistry,
  resolveDocumentHref,
  loadMessages,
}: McpAppProps & ClientOptions<TSchemas>) {
  return (
    <McpAppShell
      registry={componentRegistry}
      resolve={resolve}
      resolveDocumentHref={resolveDocumentHref}
      editorUrl={editorPath}
      verifyUrl={verifyUrl}
      loadMessages={loadMessages}
    />
  )
}
