'use client'

import 'zod/compile'
import { type ComponentType, Suspense, lazy } from 'react'

import type { SchemaRegistry } from '@rblocks/core/cms'

import type {
  EditorProps,
  McpAppProps,
  NativeBridgeProps,
} from '../pages/app-page.js'
import type { ClientOptions } from './editor.js'

export type { ClientOptions, EditorProps, McpAppProps, NativeBridgeProps }

const Editor = lazy(() =>
  import('#client/editor.jsx').then((m) => ({ default: m.Editor })),
)

const McpApp = lazy(() =>
  import('#client/mcp-app.jsx').then((m) => ({ default: m.McpApp })),
)

const NativeBridge = lazy(() =>
  import('#client/native-bridge.jsx').then((m) => ({
    default: m.NativeBridge,
  })),
)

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
  return {
    Editor: bindLazy<EditorProps, ClientOptions<TSchemas>>(Editor, options),
    McpApp: bindLazy<McpAppProps, ClientOptions<TSchemas>>(McpApp, options),
    NativeBridge: bindLazy<NativeBridgeProps, ClientOptions<TSchemas>>(
      NativeBridge,
      options,
    ),
  }
}
