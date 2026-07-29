import type {
  CallToolResult,
  McpServer,
  RegisteredTool,
  ServerContext,
  StandardSchemaWithJSON,
  ToolAnnotations,
} from '@modelcontextprotocol/server'

import { isCallToolResult } from '@modelcontextprotocol/server'

import { toolFailureText } from './failure-text.js'
import { errorResult } from './result.js'

type Parsed<Schema extends StandardSchemaWithJSON> =
  StandardSchemaWithJSON.InferOutput<Schema>

/**
 * Spelled out rather than `Omit<CallToolResult, …>`: that type carries an index
 * signature, so subtracting from it erases every member it should enforce.
 */
interface Envelope {
  content: CallToolResult['content']
  _meta?: CallToolResult['_meta']
}

/**
 * A tool answers with the payload its `outputSchema` describes, which the
 * server validates — except on `isError`, which is exempt and so carries none.
 */
type Returned<Output extends StandardSchemaWithJSON> =
  | (Envelope & { structuredContent: Parsed<Output>; isError?: false })
  | (Envelope & { isError: true })

interface ToolConfig<Output extends StandardSchemaWithJSON> {
  title: string
  description: string
  outputSchema?: Output
  annotations?: ToolAnnotations
}

/** Mirrors how the server invokes a tool: parsed arguments then context, or context alone. */
type ToolHandler<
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
      return errorResult(toolFailureText(name, error))
    }
  }
}

export class ToolServer {
  constructor(private readonly server: McpServer) {}

  readonly registerTool = <
    Output extends StandardSchemaWithJSON = StandardSchemaWithJSON,
    Input extends StandardSchemaWithJSON | undefined = undefined,
  >(
    name: string,
    config: ToolConfig<Output> & { inputSchema?: Input },
    cb: ToolHandler<Input, Output>,
  ): RegisteredTool =>
    this.server.registerTool<StandardSchemaWithJSON, StandardSchemaWithJSON>(
      name,
      config,
      guardToolCallback(name, cb),
    )
}
