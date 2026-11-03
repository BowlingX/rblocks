'use client'

import type { SchemaRegistry } from '@rblocks/core/cms'

import { NativeBridge as NativeBridgePage } from '@rblocks/native-bridge/session'

import type { NativeBridgeProps } from '../pages/app-page.js'
import type { ClientOptions } from './editor.js'

export function NativeBridge<TSchemas extends SchemaRegistry>({
  webMcp: _webMcp,
  ...props
}: NativeBridgeProps & ClientOptions<TSchemas>) {
  return <NativeBridgePage {...props} />
}
