import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import type { McpServer, ServerContext } from '@modelcontextprotocol/server'
import type { ZodType } from 'zod'

import { print } from 'graphql'

import type { GraphQLClient } from '#graphql/client.js'

import { ToolServer } from '#tools/guard.js'

export interface ToolResult {
  isError?: boolean
  content: { text: string }[]
  structuredContent?: Record<string, unknown>
}

export interface SentRequest {
  query: string
  variables: Record<string, unknown>
}

export interface QueuedAnswer<TData = unknown> {
  data: TData
  error?: unknown
}

/** The request rejects with `error`, as the client does on a GraphQL failure. */
export function failure(error: unknown): QueuedAnswer {
  return { data: undefined, error }
}

/** Pairs a fixture with its document so it is checked against that operation's result type. */
export function answer<TData, TVars>(
  _document: TypedDocumentNode<TData, TVars>,
  data: TData,
): QueuedAnswer<TData> {
  return { data }
}

export interface RecordingClient {
  gql: GraphQLClient
  sent: SentRequest[]
  /** Answers requests in order; an exhausted queue returns `{}`. */
  queue: (...responses: QueuedAnswer[]) => void
  /** Answers every request with the same payload, for single-query tools. */
  respondWith: (response: QueuedAnswer) => void
  operationNames: () => (string | undefined)[]
  lastCall: () => SentRequest
}

export function recordingClient(): RecordingClient {
  const sent: SentRequest[] = []
  let responses: QueuedAnswer[] = []
  let sticky: QueuedAnswer | undefined
  const gql = ((document: never, variables: never) => {
    sent.push({
      query: print(document),
      variables: variables as Record<string, unknown>,
    })
    const next = responses.shift() ?? sticky
    if (next?.error) return Promise.reject(next.error)
    return Promise.resolve(next ? next.data : {})
  }) as GraphQLClient

  return {
    gql,
    sent,
    queue: (...next) => {
      responses = next
    },
    respondWith: (response) => {
      sticky = response
    },
    operationNames: () =>
      sent.map((call) => call.query.match(/(?:query|mutation) (\w+)/u)?.[1]),
    lastCall: () => sent.at(-1)!,
  }
}

const NO_CONTEXT = { mcpReq: {} } as unknown as ServerContext

/** Parses args and checks the result against the tool's schemas, as the transport and server would. */
export async function callTool<Args extends Record<string, unknown>>(
  register: (server: ToolServer) => void,
  args: Args,
  ctx: ServerContext = NO_CONTEXT,
): Promise<ToolResult> {
  let callback:
    | ((args: unknown, ctx: ServerContext) => Promise<ToolResult>)
    | undefined
  let config: { inputSchema: ZodType; outputSchema?: ZodType } | undefined
  const server = new ToolServer({
    registerTool: (
      _name: string,
      registered: { inputSchema: ZodType; outputSchema?: ZodType },
      cb: unknown,
    ) => {
      config = registered
      callback = cb as (
        args: unknown,
        ctx: ServerContext,
      ) => Promise<ToolResult>
    },
    registerResource: () => {},
  } as unknown as McpServer)
  register(server)

  const result = await callback!(config!.inputSchema.parse(args), ctx)
  if (!result.isError) config!.outputSchema?.parse(result.structuredContent)
  return result
}
