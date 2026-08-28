import type { AuthInfo, OAuthTokenVerifier } from '@modelcontextprotocol/server'
import type { SchemaRegistry } from '@rblocks/core/cms'

import {
  Client,
  StreamableHTTPClientTransport,
} from '@modelcontextprotocol/client'
import {
  CLIENT_CAPABILITIES_META_KEY,
  CLIENT_INFO_META_KEY,
  OAuthError,
  OAuthErrorCode,
  PROTOCOL_VERSION_META_KEY,
} from '@modelcontextprotocol/server'
import { describe, expect, it } from 'vitest'
import { z } from 'zod'

import type { DescribeComponentInput } from './tools/components.js'

import { createMcpAppVerifyHandler } from './app-verify.js'
import { BLOCKS_MCP_ICONS } from './brand.js'
import { createMcpRouteHandler } from './handler.js'
import {
  ASSET_WRITE_SCOPE,
  CONTENT_WRITE_SCOPE,
  MCP_REQUIRED_SCOPES,
  MCP_SUPPORTED_SCOPES,
} from './scopes.js'
import { MCP_APP_VERIFY_PATH } from './tools/render/app-options.js'
import { UI_EXTENSION_ID } from './tools/render/ui-meta.js'

const RESOURCE = 'https://app.example.com/api/mcp'
const GRAPHQL_ENDPOINT = 'https://api.example.com/api/graphql'
const HOST = 'app.example.com'

const schemaRegistry: SchemaRegistry = {
  hero: {
    type: 'hero',
    displayLabel: 'Hero',
    props: z.object({ title: z.string() }),
    slots: { actions: { label: 'Actions', allowedTypes: [] } },
    externalFields: [],
  },
  banner: {
    type: 'banner',
    displayLabel: 'Banner',
    props: z.object({ text: z.string() }),
    slots: {},
    externalFields: [],
  },
}

const VALID = 'valid-token'
const NARROW = 'narrow-token'

function authInfo(token: string, scopes: string[]): AuthInfo {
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
    if (token === VALID) {
      return Promise.resolve(
        authInfo(token, [
          ...MCP_REQUIRED_SCOPES,
          CONTENT_WRITE_SCOPE,
          ASSET_WRITE_SCOPE,
        ]),
      )
    }
    if (token === NARROW) {
      return Promise.resolve(authInfo(token, ['content:read_published']))
    }
    return Promise.reject(
      new OAuthError(OAuthErrorCode.InvalidToken, 'Unknown token'),
    )
  },
}

const APP = {
  url: 'https://app.example.com/mcp-app',
  editorUrl: 'https://app.example.com/editor',
  secret: 'spec-secret-long-enough',
}

function createHandler(options: ConnectOptions = {}) {
  return createMcpRouteHandler({
    schemaRegistry,
    assetMetadataSchema: z.object({ credit: z.string().optional() }),
    resource: RESOURCE,
    issuer: 'https://auth.example.com/api/auth',
    jwksUrl: 'https://auth.example.com/api/auth/jwks',
    requiredScopes: [...MCP_REQUIRED_SCOPES],
    graphqlEndpoint: GRAPHQL_ENDPOINT,
    collabUrl: 'ws://collab.test/api/collaboration',
    verifier,
    ...options,
  })
}

function post(handler: ReturnType<typeof createHandler>, token?: string) {
  return handler(
    new Request(RESOURCE, {
      method: 'POST',
      headers: {
        host: HOST,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    }),
  )
}

interface ConnectOptions {
  app?: typeof APP
}

async function connect(token: string, options: ConnectOptions = {}) {
  const handler = createHandler(options)
  const client = new Client({ name: 'spec', version: '0.0.0' })
  const transport = new StreamableHTTPClientTransport(new URL(RESOURCE), {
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
  })
  await client.connect(transport)
  return client
}

describe('createMcpRouteHandler authorization', () => {
  it('rejects a request without a token', async () => {
    const response = await post(createHandler())
    expect(response.status).toBe(401)
  })

  it('advertises the protected resource metadata URL in the challenge', async () => {
    const response = await post(createHandler())
    expect(response.headers.get('www-authenticate')).toContain(
      'resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/api/mcp"',
    )
  })

  it('advertises every requestable scope in the challenge', async () => {
    const response = await post(createHandler())
    expect(response.headers.get('www-authenticate')).toContain(
      `scope="${MCP_SUPPORTED_SCOPES.join(' ')}"`,
    )
  })

  it('enforces only the required scopes', async () => {
    const response = await post(createHandler(), VALID)
    expect(response.status).not.toBe(403)
  })

  it('rejects an unknown token', async () => {
    const response = await post(createHandler(), 'nope')
    expect(response.status).toBe(401)
  })

  it('rejects a token missing the required scope', async () => {
    const response = await post(createHandler(), NARROW)
    expect(response.status).toBe(403)
    expect(response.headers.get('www-authenticate')).toContain(
      'insufficient_scope',
    )
  })

  it('accepts a Host header carrying the resource port', async () => {
    const handler = createMcpRouteHandler({
      schemaRegistry,
      resource: 'http://localhost:3000/api/mcp',
      issuer: 'https://auth.example.com/api/auth',
      jwksUrl: 'https://auth.example.com/api/auth/jwks',
      requiredScopes: [...MCP_REQUIRED_SCOPES],
      graphqlEndpoint: GRAPHQL_ENDPOINT,
      collabUrl: 'ws://collab.test/api/collaboration',
      verifier,
    })
    const response = await handler(
      new Request('http://localhost:3000/api/mcp', {
        method: 'POST',
        headers: {
          host: 'localhost:3000',
          'content-type': 'application/json',
        },
        body: '{}',
      }),
    )
    expect(response.status).not.toBe(403)
  })

  it('rejects a host outside the allowlist', async () => {
    const handler = createHandler()
    const response = await handler(
      new Request(RESOURCE, {
        method: 'POST',
        headers: {
          host: 'evil.example.com',
          'content-type': 'application/json',
        },
        body: '{}',
      }),
    )
    expect(response.status).toBe(403)
  })
})

describe('createMcpRouteHandler CORS', () => {
  it('answers preflight without authentication', async () => {
    const response = await createHandler()(
      new Request(RESOURCE, {
        method: 'OPTIONS',
        headers: { host: HOST, origin: 'https://inspector.example' },
      }),
    )
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
    expect(response.headers.get('access-control-allow-headers')).toContain(
      'authorization',
    )
  })

  it('makes the challenge readable cross-origin', async () => {
    const response = await post(createHandler())
    expect(response.status).toBe(401)
    expect(response.headers.get('access-control-allow-origin')).toBe('*')
  })

  it('exposes the session header to browser clients', async () => {
    const response = await post(createHandler(), VALID)
    expect(response.headers.get('access-control-expose-headers')).toBe(
      'mcp-session-id',
    )
  })
})

describe('createMcpRouteHandler server identity', () => {
  it('advertises the brand icons to a connected client', async () => {
    expect((await connect(VALID)).getServerVersion()?.icons).toEqual([
      ...BLOCKS_MCP_ICONS,
    ])
  })
})

const envelope = (protocolVersion: string) => ({
  [PROTOCOL_VERSION_META_KEY]: protocolVersion,
  [CLIENT_CAPABILITIES_META_KEY]: {},
  [CLIENT_INFO_META_KEY]: { name: 'spec', version: '0.0.0' },
})

/** A raw JSON-RPC POST; 2026-07-28 requires the routing headers alongside the envelope. */
function postRpc(
  handler: ReturnType<typeof createHandler>,
  method: string,
  params?: Record<string, unknown>,
  routing: Record<string, string> = {},
) {
  return handler(
    new Request(RESOURCE, {
      method: 'POST',
      headers: {
        host: HOST,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        authorization: `Bearer ${VALID}`,
        ...routing,
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method,
        ...(params ? { params } : {}),
      }),
    }),
  )
}

describe('createMcpRouteHandler protocol revisions', () => {
  async function toolsList(meta?: Record<string, unknown>) {
    const response = await postRpc(
      createHandler(),
      'tools/list',
      meta && { _meta: meta },
      meta && { 'mcp-method': 'tools/list' },
    )
    return { status: response.status, body: await response.text() }
  }

  it('serves a 2026-07-28 envelope request', async () => {
    const { status, body } = await toolsList(envelope('2026-07-28'))
    expect(status).toBe(200)
    expect(body).toContain('list_components')
  })

  it('rejects an envelope naming an unsupported revision', async () => {
    const { body } = await toolsList(envelope('1999-01-01'))
    expect(body).not.toContain('list_components')
    expect(body).toContain('error')
  })

  it('still serves a claim-less 2025-era request', async () => {
    const { status, body } = await toolsList()
    expect(status).toBe(200)
    expect(body).toContain('list_components')
  })
})

function describeComponent(client: Client, args: DescribeComponentInput) {
  return client.callTool({ name: 'describe_component', arguments: args })
}

describe('createMcpRouteHandler tools', () => {
  it('exposes the full tool surface', async () => {
    const client = await connect(VALID)
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name).toSorted()).toEqual([
      'create_document',
      'create_variant',
      'describe_asset_metadata',
      'describe_component',
      'edit_document',
      'find_assets',
      'find_documents',
      'finish_asset_upload',
      'get_document',
      'list_components',
      'list_document_types',
      'manage_tree',
      'update_asset',
      'update_variant',
      'upload_asset',
    ])
    await client.close()
  })

  it('declares an output schema for every tool', async () => {
    const client = await connect(VALID)
    const { tools } = await client.listTools()

    expect(
      tools.filter((tool) => !tool.outputSchema).map((tool) => tool.name),
    ).toEqual([])
    await client.close()
  })

  it('keeps every description within what a client shows unabridged', async () => {
    // Clients cut instructions and descriptions at about 2 000 characters; anything past that is never read.
    const client = await connect(VALID)
    const { tools } = await client.listTools()
    expect(
      tools
        .filter((tool) => (tool.description?.length ?? 0) > 2000)
        .map((tool) => tool.name),
    ).toEqual([])
    expect(client.getInstructions()?.length).toBeLessThanOrEqual(2000)
    await client.close()
  })

  it('returns summaries from list_components, without prop schemas', async () => {
    const client = await connect(VALID)
    const result = await client.callTool({ name: 'list_components' })
    expect(result.structuredContent).toEqual({
      components: [
        { type: 'hero', displayLabel: 'Hero', slots: ['actions'] },
        { type: 'banner', displayLabel: 'Banner', slots: [] },
      ],
    })
    await client.close()
  })

  it('returns the full projection from describe_component', async () => {
    const client = await connect(VALID)
    const result = await describeComponent(client, { types: ['hero'] })
    expect(result.structuredContent).toEqual({
      components: [
        {
          type: 'hero',
          displayLabel: 'Hero',
          propsSchema: {
            $schema: 'https://json-schema.org/draft/2020-12/schema',
            type: 'object',
            properties: { title: { type: 'string' } },
            required: ['title'],
          },
          slots: [{ name: 'actions', label: 'Actions', allowedTypes: [] }],
          externalFields: [],
          richText: [],
          references: [],
        },
      ],
    })
    await client.close()
  })

  it('describes several types in one call, in the order asked', async () => {
    const client = await connect(VALID)
    const result = await describeComponent(client, {
      types: ['banner', 'hero'],
    })
    expect(
      (
        result.structuredContent as { components: { type: string }[] }
      ).components.map((component) => component.type),
    ).toEqual(['banner', 'hero'])
    await client.close()
  })

  it('describes a repeated type once', async () => {
    const client = await connect(VALID)
    const result = await describeComponent(client, { types: ['hero', 'hero'] })
    expect(
      (result.structuredContent as { components: unknown[] }).components,
    ).toHaveLength(1)
    await client.close()
  })

  it('advertises server instructions on the handshake', async () => {
    const client = await connect(VALID)
    expect(client.getInstructions()).toContain('describe_component')
    await client.close()
  })

  it('names the known types when asked to describe an unknown component', async () => {
    const client = await connect(VALID)
    const result = await describeComponent(client, { types: ['nope'] })
    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('hero')
    await client.close()
  })

  it('refuses the whole call when one type of several is unknown', async () => {
    const client = await connect(VALID)
    const result = await describeComponent(client, { types: ['hero', 'nope'] })
    expect(result.isError).toBe(true)
    expect(JSON.stringify(result.content)).toContain('nope')
    await client.close()
  })
})

describe('createMcpRouteHandler MCP Apps', () => {
  it('hides the preview surface until an app is mounted', async () => {
    const client = await connect(VALID)
    const { tools } = await client.listTools()
    expect(tools.map((tool) => tool.name)).not.toContain('render_document')
    expect(client.getServerCapabilities()?.resources).toBeUndefined()
    await client.close()
  })

  it('binds the render tools to the preview resource', async () => {
    const client = await connect(VALID, { app: APP })
    const { tools } = await client.listTools()
    const byName = new Map(tools.map((tool) => [tool.name, tool]))
    expect(byName.get('render_document')?._meta).toEqual({
      ui: { resourceUri: 'ui://rblocks/preview', visibility: ['model', 'app'] },
    })
    expect(byName.get('preview_component')?._meta).toMatchObject({
      ui: { resourceUri: 'ui://rblocks/preview' },
    })
    expect(byName.get('read_render_snapshot')?._meta).toMatchObject({
      ui: { visibility: ['app'] },
    })
    expect(byName.get('preview_nonce')?._meta).toMatchObject({
      ui: { visibility: ['app'] },
    })
    await client.close()
  })

  async function callModern(
    name: string,
    capabilities: Record<string, unknown>,
  ) {
    const response = await postRpc(
      createHandler({ app: APP }),
      'tools/call',
      {
        name,
        arguments: {},
        _meta: {
          ...envelope('2026-07-28'),
          [CLIENT_CAPABILITIES_META_KEY]: capabilities,
        },
      },
      { 'mcp-method': 'tools/call', 'mcp-name': name },
    )
    const body = (await response.json()) as {
      result: { isError?: boolean; content: { text?: string }[] }
    }
    return body.result
  }

  it('serves the app-only tools to clients that declare MCP Apps', async () => {
    const refused = await callModern('preview_nonce', { roots: {} })
    expect(refused.isError).toBe(true)
    expect(refused.content[0]?.text).toContain('MCP Apps')

    const allowed = await callModern('preview_nonce', {
      extensions: { [UI_EXTENSION_ID]: {} },
    })
    expect(allowed.isError).toBeUndefined()
    expect(allowed.content[0]?.text).toBe('Nonce issued.')
  })

  it('issues nonces the verify handler accepts', async () => {
    const client = await connect(VALID, { app: APP })
    const result = await client.callTool({ name: 'preview_nonce' })
    const { nonce } = result.structuredContent as { nonce: string }
    const verify = createMcpAppVerifyHandler(
      APP.secret,
      'https://app.example.com',
    )
    const url = `https://app.example.com${MCP_APP_VERIFY_PATH}?n=`
    expect(verify(new Request(url + encodeURIComponent(nonce))).status).toBe(
      204,
    )
    expect(verify(new Request(`${url}forged`)).status).toBe(403)
    expect(
      createMcpAppVerifyHandler(
        'another-secret-long-enough',
        'https://app.example.com',
      )(new Request(url + encodeURIComponent(nonce))).status,
    ).toBe(403)
    await client.close()
  })

  it('refuses a short app secret', () => {
    expect(() => createHandler({ app: { ...APP, secret: 'short' } })).toThrow(
      'at least 16 characters',
    )
  })

  it('serves the preview shell as an MCP Apps resource framing the app', async () => {
    const client = await connect(VALID, { app: APP })
    const { resources } = await client.listResources()
    expect(resources.map((resource) => resource.uri)).toEqual([
      'ui://rblocks/preview',
    ])
    const { contents } = await client.readResource({
      uri: 'ui://rblocks/preview',
    })
    expect(contents[0]).toMatchObject({
      mimeType: 'text/html;profile=mcp-app',
      _meta: { ui: { csp: { frameDomains: ['https://app.example.com'] } } },
    })
    expect(contents[0]).toHaveProperty('text', expect.stringContaining(APP.url))
    await client.close()
  })

  it('refuses an app URL that is not http(s)', () => {
    expect(() =>
      createHandler({ app: { ...APP, url: 'javascript:alert(1)' } }),
    ).toThrow('must be http(s)')
  })
})
