'use client'

import type { SchemaRegistry } from '@rblocks/core/cms'

import type { EditorProps, McpAppProps } from '../pages/app-page.js'

import { Editor, type ClientOptions } from './editor.js'
import { McpApp } from './mcp-app.js'

export type { ClientOptions, EditorProps, McpAppProps }

export function createClient<TSchemas extends SchemaRegistry>(
  options: ClientOptions<TSchemas>,
) {
  const BoundEditor = (props: EditorProps) => <Editor {...props} {...options} />
  const BoundMcpApp = (props: McpAppProps) => <McpApp {...props} {...options} />
  return { Editor: BoundEditor, McpApp: BoundMcpApp }
}
