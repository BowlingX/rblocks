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
import { SpanStatusCode, trace } from '@opentelemetry/api'
import { logger } from '@rblocks/core/logger'
import { captureInput, recordError } from '@rblocks/core/observability'

import { withMcpSpan } from '#observability.js'
import { MCP_REQUIRED_SCOPES } from '#scopes.js'
import { coversTool, securitySchemesFor } from '#tool-scopes.js'
import { toolFailure } from '#tools/failure-text.js'
import { errorResult } from '#tools/result.js'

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
      const span = trace.getActiveSpan()
      if (span) recordError(span, error)
      logger.error({ err: error, tool: name, component: 'mcp' }, 'Tool failed')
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
    const guarded = guardToolCallback(name, cb)
    this.server.registerTool<StandardSchemaWithJSON, StandardSchemaWithJSON>(
      name,
      {
        ...config,
        _meta: {
          ...config._meta,
          securitySchemes: securitySchemesFor(name, this.required),
        },
      },
      (...args: [unknown, ServerContext] | [ServerContext]) => {
        const ctx = args.length === 2 ? args[1] : args[0]
        return withMcpSpan(
          'tools/call',
          ctx,
          { 'gen_ai.tool.name': name, 'gen_ai.operation.name': 'execute_tool' },
          async (span) => {
            if (args.length === 2)
              captureInput(span, 'gen_ai.tool.call.arguments', args[0])
            const result = await guarded(...args)
            if (result.isError) {
              span.setStatus({ code: SpanStatusCode.ERROR })
              span.setAttribute('error.type', 'tool_error')
            }
            return result
          },
        )
      },
    )
  }

  readonly registerResource = (
    name: string,
    uri: string,
    config: ResourceMetadata,
    read: ReadResourceCallback,
  ) =>
    this.server.registerResource(name, uri, config, (url, ctx) =>
      withMcpSpan('resources/read', ctx, { 'mcp.resource.uri': uri }, () =>
        read(url, ctx),
      ),
    )
}
