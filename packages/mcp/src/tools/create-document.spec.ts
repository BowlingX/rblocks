import type { AuthInfo, OAuthTokenVerifier } from '@modelcontextprotocol/server'

import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client'
import { OAuthError, OAuthErrorCode } from '@modelcontextprotocol/server'
import { beforeEach, describe, expect, it } from 'vitest'
import * as Y from 'yjs'
import { z } from 'zod'

import type {
  McpDocumentTypeRegistry,
  McpSchemaRegistry,
} from '../registry/types.js'

import { createMcpRouteHandler } from '../handler.js'
import { CONTENT_WRITE_SCOPE, MCP_REQUIRED_SCOPES } from '../scopes.js'

const RESOURCE = 'https://app.example.com/api/mcp'
const HOST = 'app.example.com'
const GRAPHQL_ENDPOINT = 'https://api.example.com/api/graphql'
const WRITER = 'writer-token'
const READER = 'reader-token'

const schemaRegistry: McpSchemaRegistry = {
  hero: { type: 'hero', props: z.object({}), externalFields: [] },
}

const documentTypeRegistry: McpDocumentTypeRegistry = {
  page: { type: 'page', meta: z.object({}), externalFields: [] },
}

function auth(token: string, scopes: string[]): AuthInfo {
  return {
    token,
    clientId: 'test-client',
    scopes,
    expiresAt: Math.floor(Date.now() / 1000) + 300,
    resource: new URL(RESOURCE),
  }
}

const verifier: OAuthTokenVerifier = {
  verifyAccessToken(token) {
    if (token === WRITER) {
      return Promise.resolve(
        auth(token, [...MCP_REQUIRED_SCOPES, CONTENT_WRITE_SCOPE]),
      )
    }
    if (token === READER) {
      return Promise.resolve(auth(token, [...MCP_REQUIRED_SCOPES]))
    }
    return Promise.reject(
      new OAuthError(OAuthErrorCode.InvalidToken, 'Unknown token'),
    )
  },
}

let sent: { query: string; variables: Record<string, unknown> }[] = []
let responses: unknown[] = []

function stubFetch(): typeof fetch {
  return (async (_input: RequestInfo | URL, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body)) as {
      query: string
      variables: Record<string, unknown>
    }
    sent.push(body)
    const data = responses.shift() ?? {}
    return new Response(JSON.stringify({ data }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as unknown as typeof fetch
}

async function connect(token: string) {
  const handler = createMcpRouteHandler({
    schemaRegistry,
    documentTypeRegistry,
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
      authProvider: { token: () => Promise.resolve(token) },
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

function siblingOrders(field: string, orders: string[]) {
  return { [field]: { nodes: orders.map((orderIndex) => ({ orderIndex })) } }
}

function operationNames() {
  return sent.map((call) => call.query.match(/(?:query|mutation) (\w+)/u)?.[1])
}

function lastCall() {
  return sent.at(-1)!
}

beforeEach(() => {
  sent = []
  responses = []
})

describe('write scope gating', () => {
  it('connects a token without content:write and withholds the write tools', async () => {
    const client = await connect(READER)
    const names = (await client.listTools()).tools.map((tool) => tool.name)

    expect(names).not.toContain('create_document')
    expect(names).not.toContain('edit_document')
    expect(names).toContain('get_document')
    await client.close()
  })

  it('serves the write tools to a token that carries content:write', async () => {
    const client = await connect(WRITER)
    const names = (await client.listTools()).tools.map((tool) => tool.name)

    expect(names).toContain('create_document')
    expect(names).toContain('edit_document')
    await client.close()
  })
})

describe('create_document', () => {
  it('commits the content row before the tree node, so the room can load', async () => {
    responses = [
      siblingOrders('treeChildren', []),
      { createDocumentWithContent: { result: { documentId: 'd1' } } },
      {
        addTreeNode: {
          result: { rowId: 'r1', slug: 'about', slugPath: 'about' },
        },
      },
    ]
    const client = await connect(WRITER)

    const result = await client.callTool({
      name: 'create_document',
      arguments: { kind: 'page', name: 'About', slug: 'about', type: 'page' },
    })

    expect(operationNames()).toEqual([
      'McpTreeChildOrders',
      'McpCreateDocument',
      'McpAddTreeNode',
    ])
    expect(result.structuredContent).toMatchObject({
      kind: 'page',
      rowId: 'r1',
      slugPath: 'about',
    })
    await client.close()
  })

  it('appends after the existing siblings instead of colliding on the default', async () => {
    responses = [
      siblingOrders('treeChildren', ['a0', 'a1']),
      { createDocumentWithContent: { result: { documentId: 'd1' } } },
      { addTreeNode: { result: { rowId: 'r1', slug: 'x', slugPath: 'x' } } },
    ]
    const client = await connect(WRITER)

    await client.callTool({
      name: 'create_document',
      arguments: { kind: 'page', name: 'X', slug: 'x', type: 'page' },
    })

    expect(lastCall().variables['orderIndex']).toBe('a2')
    await client.close()
  })

  it('seeds the content row with a blank document carrying the type', async () => {
    responses = [
      siblingOrders('treeChildren', []),
      { createDocumentWithContent: { result: { documentId: 'd1' } } },
      { addTreeNode: { result: { rowId: 'r1', slug: 'x', slugPath: 'x' } } },
    ]
    const client = await connect(WRITER)

    await client.callTool({
      name: 'create_document',
      arguments: { kind: 'page', name: 'X', slug: 'x', type: 'page' },
    })

    const ydoc = new Y.Doc()
    Y.applyUpdate(
      ydoc,
      Buffer.from(String(sent[1]!.variables['data']), 'base64'),
    )
    expect(ydoc.getMap('meta').get('type')).toBe('page')
    await client.close()
  })

  it('creates a symbol in a single atomic mutation', async () => {
    responses = [
      siblingOrders('symbolChildren', []),
      {
        createSymbolWithDocument: {
          result: { rowId: 's1', slug: 'footer', slugPath: 'footer' },
        },
      },
    ]
    const client = await connect(WRITER)

    await client.callTool({
      name: 'create_document',
      arguments: { kind: 'symbol', name: 'Footer', slug: 'footer' },
    })

    expect(operationNames()).toEqual([
      'McpSymbolChildOrders',
      'McpCreateSymbol',
    ])
    await client.close()
  })

  it('seeds a page from a template and inherits its type', async () => {
    responses = [
      siblingOrders('treeChildren', []),
      { templateTrees: { nodes: [{ documentId: 'tpl-doc' }] } },
      {
        createDocumentFromTemplate: {
          result: { documentId: 'd1', type: 'page' },
        },
      },
      { addTreeNode: { result: { rowId: 'r1', slug: 'x', slugPath: 'x' } } },
    ]
    const client = await connect(WRITER)

    await client.callTool({
      name: 'create_document',
      arguments: {
        kind: 'page',
        name: 'X',
        slug: 'x',
        fromTemplate: 'tpl-row',
      },
    })

    expect(operationNames()).toEqual([
      'McpTreeChildOrders',
      'McpResolveTemplate',
      'McpCreateDocumentFromTemplate',
      'McpAddTreeNode',
    ])
    expect(lastCall().variables['type']).toBe('page')
    await client.close()
  })

  it('reports a template row that does not exist', async () => {
    responses = [
      siblingOrders('treeChildren', []),
      { templateTrees: { nodes: [] } },
    ]
    const client = await connect(WRITER)

    const result = await client.callTool({
      name: 'create_document',
      arguments: {
        kind: 'page',
        name: 'X',
        slug: 'x',
        fromTemplate: 'nope',
      },
    })

    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('No template for row')
    await client.close()
  })

  it('refuses a template seed for anything but a page', async () => {
    const client = await connect(WRITER)

    const result = await client.callTool({
      name: 'create_document',
      arguments: {
        kind: 'symbol',
        name: 'X',
        slug: 'x',
        fromTemplate: 'tpl-row',
      },
    })

    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('Only a page')
    await client.close()
  })

  it('rejects a type on a symbol, which has none', async () => {
    const client = await connect(WRITER)
    const result = await client.callTool({
      name: 'create_document',
      arguments: {
        kind: 'symbol',
        name: 'Footer',
        slug: 'footer',
        type: 'page',
      },
    })
    expect(result.isError).toBe(true)
    expect(sent).toHaveLength(0)
    await client.close()
  })

  it('rejects an unknown document type before writing anything', async () => {
    const client = await connect(WRITER)
    const result = await client.callTool({
      name: 'create_document',
      arguments: { kind: 'page', name: 'X', slug: 'x', type: 'nope' },
    })
    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('page')
    expect(sent).toHaveLength(0)
    await client.close()
  })

  it('rejects a slug the tree constraint would reject', async () => {
    const client = await connect(WRITER)
    const result = await client.callTool({
      name: 'create_document',
      arguments: { kind: 'page', name: 'X', slug: 'Not A Slug' },
    })
    expect(result.isError).toBe(true)
    expect(sent).toHaveLength(0)
    await client.close()
  })
})
