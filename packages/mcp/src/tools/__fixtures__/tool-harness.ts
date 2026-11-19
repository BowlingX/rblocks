import type { TypedDocumentNode } from '@graphql-typed-document-node/core'
import type { McpServer, ServerContext } from '@modelcontextprotocol/server'
import type { ZodType } from 'zod'

import { GraphQLRequestError } from '@rblocks/core/cms'
import { print } from 'graphql'

import type { GraphQLClient } from '#graphql/client.js'

import { exchanging } from '#__fixtures__/handler.js'
import { droppedKeyPaths } from '#edit/undeclared-keys.js'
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

/** A refusal the backend answers with an error code. */
export function refused(code: string, extensions: object = {}) {
  return failure(
    new GraphQLRequestError('refused', 200, [
      { message: `Refused (${code}).`, code, ...extensions },
    ]),
  )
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

export interface FetchRequest extends SentRequest {
  url: string
  authorization: string | null
}

export interface RecordingFetch extends Omit<RecordingClient, 'gql' | 'sent'> {
  fetchFn: typeof fetch
  sent: FetchRequest[]
}

function answerQueue() {
  let responses: QueuedAnswer[] = []
  let sticky: QueuedAnswer | undefined
  return {
    queue: (...next: QueuedAnswer[]) => {
      responses = next
    },
    respondWith: (response: QueuedAnswer) => {
      sticky = response
    },
    next: () => responses.shift() ?? sticky,
  }
}

function recorder<T extends SentRequest>() {
  const sent: T[] = []
  return {
    sent,
    operationNames: () =>
      sent.map((call) => call.query.match(/(?:query|mutation) (\w+)/u)?.[1]),
    lastCall: () => sent.at(-1)!,
  }
}

export function recordingClient(): RecordingClient {
  const { next, ...answers } = answerQueue()
  const calls = recorder<SentRequest>()
  const gql = ((document: never, variables: never) => {
    calls.sent.push({
      query: print(document),
      variables: variables as Record<string, unknown>,
    })
    const answer = next()
    if (answer?.error) return Promise.reject(answer.error)
    return Promise.resolve(answer ? answer.data : {})
  }) as GraphQLClient

  return { gql, ...calls, ...answers }
}

/** Answers the GraphQL requests a route handler sends over `fetch`; a queued `failure` becomes a GraphQL error. */
export function recordingFetch(): RecordingFetch {
  const { next, ...answers } = answerQueue()
  const calls = recorder<FetchRequest>()
  const fetchFn = exchanging(async (input, init) => {
    calls.sent.push({
      ...(JSON.parse(String(init?.body)) as SentRequest),
      url: String(input),
      authorization: new Headers(init?.headers).get('authorization'),
    })
    const answer = next()
    return Response.json(
      answer?.error ? { errors: [answer.error] } : { data: answer?.data ?? {} },
    )
  })

  return { fetchFn, ...calls, ...answers }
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
  if (!result.isError && config!.outputSchema) {
    const parsed = config!.outputSchema.parse(result.structuredContent)
    const undeclared = droppedKeyPaths(result.structuredContent, parsed)
    if (undeclared.length > 0) {
      throw new Error(
        `Output keys outside the schema: ${undeclared.join(', ')}`,
      )
    }
  }
  return result
}
