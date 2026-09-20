'use client'

// The browser half of the pair in `instrumentation`: the editor builds its
// registry client side, and an app imports this before its own schemas. Must
// stay the first import; a schema built before it is never compiled.
import 'zod/compile'
import { Suspense, lazy } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'

import type { EditorProps, McpAppProps } from '../pages/app-page.js'

import { Editor, type ClientOptions } from './editor.js'

export type { ClientOptions, EditorProps, McpAppProps }

const McpApp = lazy(() =>
  import('#client/mcp-app.jsx').then((m) => ({ default: m.McpApp })),
)

export function createClient<TSchemas extends SchemaRegistry>(
  options: ClientOptions<TSchemas>,
) {
  const BoundEditor = (props: EditorProps) => <Editor {...props} {...options} />
  const BoundMcpApp = (props: McpAppProps) => (
    <Suspense fallback={null}>
      <McpApp {...props} {...options} />
    </Suspense>
  )
  return { Editor: BoundEditor, McpApp: BoundMcpApp }
}
