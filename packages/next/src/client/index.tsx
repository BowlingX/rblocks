'use client'

import 'zod/compile'
import { type ComponentType, Suspense, lazy } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'

import type {
  EditorProps,
  McpAppProps,
  NativeBridgeProps,
} from '../pages/app-page.js'

import { Editor, type ClientOptions } from './editor.js'

export type { ClientOptions, EditorProps, McpAppProps, NativeBridgeProps }

const McpApp = lazy(() =>
  import('#client/mcp-app.jsx').then((m) => ({ default: m.McpApp })),
)

const NativeBridge = lazy(() =>
  import('#client/native-bridge.jsx').then((m) => ({
    default: m.NativeBridge,
  })),
)

/** A page loaded on first render, with the client options bound in. */
function bindLazy<P extends object, O extends object>(
  Page: ComponentType<P & O>,
  options: O,
) {
  return (props: P) => (
    <Suspense fallback={null}>
      <Page {...props} {...options} />
    </Suspense>
  )
}

export function createClient<TSchemas extends SchemaRegistry>(
  options: ClientOptions<TSchemas>,
) {
  const BoundEditor = (props: EditorProps) => <Editor {...props} {...options} />
  return {
    Editor: BoundEditor,
    McpApp: bindLazy<McpAppProps, ClientOptions<TSchemas>>(McpApp, options),
    NativeBridge: bindLazy<NativeBridgeProps, ClientOptions<TSchemas>>(
      NativeBridge,
      options,
    ),
  }
}
