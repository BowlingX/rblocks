import type {
  AuthInfo,
  ClientCapabilities,
  StandardSchemaWithJSON,
} from '@modelcontextprotocol/server'

import {
  CLIENT_CAPABILITIES_META_KEY,
  isJSONRPCRequest,
} from '@modelcontextprotocol/server'
import { isPlainObject } from 'es-toolkit'

import type { ToolConfig, ToolHandler, ToolServer } from '#tools/guard.js'

export const PREVIEW_RESOURCE_URI = 'ui://rblocks/preview'

export const UI_EXTENSION_ID = 'io.modelcontextprotocol/ui'

type UiVisibility = 'model' | 'app'

/** MCP Apps binding: the host renders `resourceUri` when this tool answers. */
export function uiToolMeta(visibility: UiVisibility[]) {
  return { ui: { resourceUri: PREVIEW_RESOURCE_URI, visibility } }
}

const NO_UI = 'declaresNoUi'

function declaresNoUi(message: unknown) {
  const meta = isJSONRPCRequest(message) ? message.params?._meta : undefined
  const capabilities = (meta as Record<string, unknown> | undefined)?.[
    CLIENT_CAPABILITIES_META_KEY
  ]
  return (
    isPlainObject(capabilities) &&
    !(capabilities as ClientCapabilities).extensions?.[UI_EXTENSION_ID]
  )
}

/**
 * Marks a caller that declares its capabilities without MCP Apps, for the server factory, which sees the caller alone.
 * A 2025-era request declares none, so its support stays unknown; a malformed declaration is the SDK's to refuse.
 */
export function withUiDeclaration(authInfo: AuthInfo, messages: unknown[]) {
  if (!messages.some((message) => declaresNoUi(message))) return authInfo
  return { ...authInfo, extra: { ...authInfo.extra, [NO_UI]: true } }
}

export const isWithoutUi = (authInfo: AuthInfo) =>
  authInfo.extra?.[NO_UI] === true

/** Declares the tool app-only; `registerRenderTools` leaves these out for a caller without MCP Apps. */
export function registerAppOnlyTool<
  Output extends StandardSchemaWithJSON = StandardSchemaWithJSON,
  Input extends StandardSchemaWithJSON | undefined = undefined,
>(
  server: ToolServer,
  name: string,
  config: Omit<ToolConfig<Output>, '_meta'> & { inputSchema?: Input },
  cb: ToolHandler<Input, Output>,
) {
  server.registerTool(name, { ...config, _meta: uiToolMeta(['app']) }, cb)
}
