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

export interface RecordingClient {
  gql: GraphQLClient
  sent: SentRequest[]
  /** Answers requests in order; an exhausted queue returns `{}`. */
  queue: (...responses: unknown[]) => void
  /** Answers every request with the same payload, for single-query tools. */
  respondWith: (response: unknown) => void
  operationNames: () => (string | undefined)[]
  lastCall: () => SentRequest
}

export function recordingClient(): RecordingClient {
  const sent: SentRequest[] = []
  let responses: unknown[] = []
  let sticky: unknown
  const gql = ((document: never, variables: never) => {
    sent.push({
      query: print(document),
      variables: variables as Record<string, unknown>,
    })
    return Promise.resolve(responses.shift() ?? sticky ?? {})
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

/** Parses args with the schema the tool registered, as the transport would. */
export function callTool(
  register: (server: ToolServer) => void,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  let callback: ((args: unknown) => Promise<ToolResult>) | undefined
  let schema: ZodType | undefined
  const server = new ToolServer({
    registerTool: (
      _name: string,
      config: { inputSchema: ZodType },
      cb: unknown,
    ) => {
      schema = config.inputSchema
      callback = cb as (args: unknown) => Promise<ToolResult>
    },
  } as unknown as McpServer)
  register(server)
  return callback!(schema!.parse(args))
}
