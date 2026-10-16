import type {
  CallToolResult,
  McpServer,
  ReadResourceCallback,
  ResourceMetadata,
  ServerContext,
  StandardSchemaWithJSON,
  ToolAnnotations,
} from '@modelcontextprotocol/server'

import { isCallToolResult } from '@modelcontextprotocol/server'
import { isUnauthenticatedError } from '@rblocks/core/cms'

import { markTokenRejected } from '#auth/rejected-token.js'
import { MCP_REQUIRED_SCOPES } from '#scopes.js'
import { coversTool, securitySchemesFor } from '#tool-scopes.js'

import { toolFailure } from './failure-text.js'
import { errorResult } from './result.js'

type Parsed<Schema extends StandardSchemaWithJSON> =
  StandardSchemaWithJSON.InferOutput<Schema>

/** Not `Omit<CallToolResult, …>`: that type's index signature would erase every member. */
interface Envelope {
  content: CallToolResult['content']
  _meta?: CallToolResult['_meta']
}

/** The server validates the payload against `outputSchema`; `isError` is exempt and so carries none. */
type Returned<Output extends StandardSchemaWithJSON> =
  | (Envelope & { structuredContent: Parsed<Output>; isError?: false })
  | (Envelope & { isError: true })

export interface ToolConfig<Output extends StandardSchemaWithJSON> {
  title: string
  description: string
  outputSchema?: Output
  annotations?: ToolAnnotations
  _meta?: Record<string, unknown>
}

/** Mirrors how the server invokes a tool: parsed arguments then context, or context alone. */
export type ToolHandler<
  Input extends StandardSchemaWithJSON | undefined,
  Output extends StandardSchemaWithJSON,
> = Input extends StandardSchemaWithJSON
  ? (
      args: Parsed<Input>,
      ctx: ServerContext,
    ) => Returned<Output> | Promise<Returned<Output>>
  : (ctx: ServerContext) => Returned<Output> | Promise<Returned<Output>>

/** The handler's own parameter types are erased here, so the result is verified rather than assumed. */
type AnyToolHandler = (...args: never[]) => unknown

async function invoke(
  cb: AnyToolHandler,
  args: unknown[],
): Promise<CallToolResult> {
  const result: unknown = await Reflect.apply(cb, undefined, args)
  if (isCallToolResult(result)) return result
  throw new Error('The tool did not answer with a tool result.')
}

export function guardToolCallback(name: string, cb: AnyToolHandler) {
  return async (...args: unknown[]): Promise<CallToolResult> => {
    try {
      return await invoke(cb, args)
    } catch (error) {
      console.error('[mcp]', name, error)
      if (isUnauthenticatedError(error)) {
        markTokenRejected((args.at(-1) as ServerContext).http?.authInfo)
      }
      const { text, code } = toolFailure(name, error)
      return errorResult(text, code)
    }
  }
}

interface ToolScopes {
  /** What every token holds; the base of each tool's `securitySchemes`. */
  required?: readonly string[]
  /** Leaves out the tools these do not reach; absent offers every tool. */
  offered?: readonly string[] | undefined
}

export class ToolServer {
  private readonly required: readonly string[]
  private readonly offered: ReadonlySet<string> | null

  constructor(
    private readonly server: McpServer,
    { required = MCP_REQUIRED_SCOPES, offered }: ToolScopes = {},
  ) {
    this.required = required
    this.offered = offered ? new Set(offered) : null
  }

  readonly registerTool = <
    Output extends StandardSchemaWithJSON = StandardSchemaWithJSON,
    Input extends StandardSchemaWithJSON | undefined = undefined,
  >(
    name: string,
    config: ToolConfig<Output> & { inputSchema?: Input },
    cb: ToolHandler<Input, Output>,
  ) => {
    if (this.offered && !coversTool(name, this.offered)) return
    this.server.registerTool<StandardSchemaWithJSON, StandardSchemaWithJSON>(
      name,
      {
        ...config,
        _meta: {
          ...config._meta,
          securitySchemes: securitySchemesFor(name, this.required),
        },
      },
      guardToolCallback(name, cb),
    )
  }

  readonly registerResource = (
    name: string,
    uri: string,
    config: ResourceMetadata,
    read: ReadResourceCallback,
  ) => this.server.registerResource(name, uri, config, read)
}
