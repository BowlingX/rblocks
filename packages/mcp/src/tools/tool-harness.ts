import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import type { McpServer } from '@modelcontextprotocol/server'
import type { ZodType } from 'zod'

import { print } from 'graphql'

import type { GraphQLClient } from '../graphql/client.js'

import { ToolServer } from './guard.js'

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
}

/**
 * Pairs a fixture with the document it answers, so it is checked against that
 * operation's result type rather than passed as an opaque object.
 */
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

/**
 * Parses args with the schema the tool registered and checks the result against
 * its `outputSchema`, as the transport and the server would.
 */
export async function callTool<Args extends Record<string, unknown>>(
  register: (server: ToolServer) => void,
  args: Args,
): Promise<ToolResult> {
  let callback: ((args: unknown) => Promise<ToolResult>) | undefined
  let config: { inputSchema: ZodType; outputSchema?: ZodType } | undefined
  const server = new ToolServer({
    registerTool: (
      _name: string,
      registered: { inputSchema: ZodType; outputSchema?: ZodType },
      cb: unknown,
    ) => {
      config = registered
      callback = cb as (args: unknown) => Promise<ToolResult>
    },
  } as unknown as McpServer)
  register(server)

  const result = await callback!(config!.inputSchema.parse(args))
  if (!result.isError) config!.outputSchema?.parse(result.structuredContent)
  return result
}
