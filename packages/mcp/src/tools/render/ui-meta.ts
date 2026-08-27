import type {
  ClientCapabilities,
  ServerContext,
  StandardSchemaWithJSON,
} from '@modelcontextprotocol/server'

import { CLIENT_CAPABILITIES_META_KEY } from '@modelcontextprotocol/server'

import type { ToolConfig, ToolHandler, ToolServer } from '#tools/guard.js'

import { errorResult } from '#tools/result.js'

export const PREVIEW_RESOURCE_URI = 'ui://rblocks/preview'

export const UI_EXTENSION_ID = 'io.modelcontextprotocol/ui'

type UiVisibility = 'model' | 'app'

/** MCP Apps binding: the host renders `resourceUri` when this tool answers. */
export function uiToolMeta(visibility: UiVisibility[]) {
  return { ui: { resourceUri: PREVIEW_RESOURCE_URI, visibility } }
}

function clientCapabilitiesOf(ctx: Partial<ServerContext> | undefined) {
  const envelope = ctx?.mcpReq?.envelope as Record<string, unknown> | undefined
  return envelope?.[CLIENT_CAPABILITIES_META_KEY] as
    | ClientCapabilities
    | undefined
}

/**
 * The refusal for a client that declared its capabilities without MCP Apps;
 * null when it did, or when the request carries no envelope (2025 era).
 */
function uiClientOnly(ctx: Partial<ServerContext> | undefined) {
  const capabilities = clientCapabilitiesOf(ctx)
  if (!capabilities || capabilities.extensions?.[UI_EXTENSION_ID]) return null
  return errorResult(
    'This tool serves the preview app; the client did not declare MCP Apps support.',
  )
}

/** Declares the tool app-only and refuses clients that cannot host the app; the server passes its context last. */
export function registerAppOnlyTool<
  Output extends StandardSchemaWithJSON = StandardSchemaWithJSON,
  Input extends StandardSchemaWithJSON | undefined = undefined,
>(
  server: ToolServer,
  name: string,
  config: Omit<ToolConfig<Output>, '_meta'> & { inputSchema?: Input },
  cb: ToolHandler<Input, Output>,
) {
  const guarded = (...args: unknown[]) =>
    uiClientOnly(args.at(-1) as Partial<ServerContext>) ??
    Reflect.apply(cb, undefined, args)
  return server.registerTool(
    name,
    { ...config, _meta: uiToolMeta(['app']) },
    guarded as ToolHandler<Input, Output>,
  )
}
