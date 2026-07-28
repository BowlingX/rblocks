import type { AuthInfo, OAuthTokenVerifier } from '@modelcontextprotocol/server'

import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client'
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server'
import { beforeEach, describe, expect, it } from 'vitest'
import { z } from 'zod'

import type { McpSchemaRegistry } from '../registry/types.js'

import { createMcpRouteHandler } from '../handler.js'
import { MCP_REQUIRED_SCOPES } from '../scopes.js'

const RESOURCE = 'https://app.example.com/api/mcp'
const HOST = 'app.example.com'
const GRAPHQL_ENDPOINT = 'https://api.example.com/api/graphql'
const TOKEN = 'valid-token'

const schemaRegistry: McpSchemaRegistry = {
  hero: {
    type: 'hero',
    props: z.object({ title: z.string() }),
    externalFields: [],
  },
}

const verifier: OAuthTokenVerifier = {
  verifyAccessToken(token) {
    if (token !== TOKEN) {
      return Promise.reject(
        new OAuthError(OAuthErrorCode.InvalidToken, 'Unknown token'),
      )
    }
    return Promise.resolve({
      token,
      clientId: 'test-client',
      scopes: [...MCP_REQUIRED_SCOPES],
      expiresAt: Math.floor(Date.now() / 1000) + 300,
      resource: new URL(RESOURCE),
    } satisfies AuthInfo)
  },
}

interface Recorded {
  url: string
  authorization: string | null
  query: string
  variables: Record<string, unknown>
}

let recorded: Recorded[] = []
let nextData: unknown = {}

function stubFetch(): typeof fetch {
  return (async (input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      query: string
      variables: Record<string, unknown>
    }
    recorded.push({
      url: String(input),
      authorization:
        (init?.headers as Record<string, string> | undefined)?.[
          'authorization'
        ] ?? null,
      query: body.query,
      variables: body.variables,
    })
    return new Response(JSON.stringify({ data: nextData }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as unknown as typeof fetch
}

async function connect() {
  const handler = createMcpRouteHandler({
    schemaRegistry,
    resource: RESOURCE,
    issuer: 'https://auth.example.com/api/auth',
    jwksUrl: 'https://auth.example.com/api/auth/jwks',
    requiredScopes: [...MCP_REQUIRED_SCOPES],
    graphqlEndpoint: GRAPHQL_ENDPOINT,
    collabUrl: 'ws://collab.test/api/collaboration',
    verifier,
    fetchFn: stubFetch(),
  })
  const client = new Client({ name: 'spec', version: '0.0.0' })
  await client.connect(
    new StreamableHTTPClientTransport(new URL(RESOURCE), {
      authProvider: { token: () => Promise.resolve(TOKEN) },
      fetch: (url, init) =>
        handler(
          new Request(url, {
            ...init,
            headers: {
              ...Object.fromEntries(new Headers(init?.headers)),
              host: HOST,
            },
          }),
        ),
    }),
  )
  return client
}

beforeEach(() => {
  recorded = []
  nextData = {}
})

describe('content read tools', () => {
  it('queries GraphQL as the caller, forwarding their bearer token', async () => {
    nextData = { findDocuments: { nodes: [{ rowId: 'r1', name: 'About' }] } }
    const client = await connect()

    const result = await client.callTool({
      name: 'find_documents',
      arguments: { query: 'about' },
    })

    expect(recorded).toHaveLength(1)
    expect(recorded[0]!.url).toBe(GRAPHQL_ENDPOINT)
    expect(recorded[0]!.authorization).toBe(`Bearer ${TOKEN}`)
    expect(result.structuredContent).toEqual({
      results: [{ rowId: 'r1', name: 'About' }],
    })
    await client.close()
  })

  it('routes kind to the matching tree search', async () => {
    nextData = { findSymbols: { nodes: [] } }
    const client = await connect()

    await client.callTool({
      name: 'find_documents',
      arguments: { query: 'footer', kind: 'symbol' },
    })

    expect(recorded[0]!.query).toContain('McpFindSymbols')
    await client.close()
  })

  it('passes the type filter through only for pages', async () => {
    nextData = { findDocuments: { nodes: [] } }
    const client = await connect()

    await client.callTool({
      name: 'find_documents',
      arguments: { query: 'report', type: ['post'] },
    })

    expect(recorded[0]!.variables).toMatchObject({
      query: 'report',
      type: ['post'],
    })
    await client.close()
  })

  it('reports a missing document rather than returning an empty result', async () => {
    nextData = { documentTrees: { nodes: [] } }
    const client = await connect()

    const result = await client.callTool({
      name: 'get_document',
      arguments: { rowId: 'missing' },
    })

    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('find_documents')
    await client.close()
  })

  it('reads the assembled copy from GraphQL when asked for it', async () => {
    // The default path reads the live room instead, which needs a running
    // collaboration server and is covered end to end rather than here.
    nextData = {
      documentTrees: {
        nodes: [
          {
            rowId: 'r1',
            name: 'About',
            slugPath: 'about',
            type: 'page',
            documentId: 'd1',
            defaultVariant: { rowId: 'v1' },
            resolvedDocument: { root: [] },
            inlinedSymbolIds: ['sym1'],
          },
        ],
      },
    }
    const client = await connect()

    const result = await client.callTool({
      name: 'get_document',
      arguments: { rowId: 'r1', assembled: true },
    })

    expect(result.structuredContent).toMatchObject({
      rowId: 'r1',
      content: { root: [] },
      inlinedSymbolIds: ['sym1'],
    })
    await client.close()
  })

  it('surfaces the id, kind and layout snapshot an asset reference needs', async () => {
    nextData = {
      assetSearchNodes: {
        nodes: [
          {
            __typename: 'AssetNode',
            rowId: 'n1',
            name: 'Hero shot',
            slug: 'hero-shot',
            asset: {
              __typename: 'ImageAsset',
              rowId: 'a1',
              category: 'image',
              state: 'ready',
              contentType: 'image/png',
              width: 1600,
              height: 900,
              thumbhash: 'abc123',
            },
          },
        ],
      },
    }
    const client = await connect()

    const result = await client.callTool({
      name: 'find_assets',
      arguments: { query: 'hero' },
    })

    // width/height/thumbhash are what let a page reserve space before the
    // image loads; they live on ImageAsset, not on the Asset interface.
    // `assetId` is the asset's own row — `nodeRowId` addresses the library
    // entry holding it, and writing that one into a prop resolves to nothing.
    expect(result.structuredContent).toMatchObject({
      results: [
        {
          nodeRowId: 'n1',
          assetId: 'a1',
          kind: 'image',
          state: 'ready',
          width: 1600,
          height: 900,
          thumbhash: 'abc123',
        },
      ],
    })
    await client.close()
  })
})
