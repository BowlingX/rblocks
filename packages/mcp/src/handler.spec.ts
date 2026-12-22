import type { Client } from '@modelcontextprotocol/client'
import type { SchemaRegistry } from '@rblocks/core/cms'
import type { CollectionRegistry } from '@rblocks/core/schema'

import {
  CLIENT_CAPABILITIES_META_KEY,
  CLIENT_INFO_META_KEY,
  PROTOCOL_VERSION_META_KEY,
  type ServerEvent,
} from '@modelcontextprotocol/server'
import { createLookupRegistry } from '@rblocks/core/cms/lookups'
import { reference } from '@rblocks/core/fields'
import {
  defineCollection,
  defineComponent,
  defineLookup,
  defineLookupResolver,
  field,
} from '@rblocks/core/schema'
import { isEmptyObject, isPlainObject } from 'es-toolkit'
import { expect, it, vi } from 'vitest'
import * as z from 'zod'

import {
  connectClient,
  exchangedToken,
  exchanging,
  HOST,
  RESOURCE,
  ROUTE_OPTIONS,
} from '#__fixtures__/handler.js'
import { stubVerifier } from '#auth/__fixtures__/verifier.js'

import type { DescribeComponentInput } from './tools/components.js'

import { createMcpAppVerifyHandler } from './app-verify.js'
import { BLOCKS_MCP_ICONS } from './brand.js'
import { createMcpRouteHandler } from './handler.js'
import {
  ASSET_WRITE_SCOPE,
  CLIENT_CREDENTIALS_EXTENSION,
  CONTENT_WRITE_SCOPE,
  endpointScopes,
  initialScopes,
  MCP_REQUIRED_SCOPES,
  USER_MANAGE_SCOPE,
  AUDIT_READ_SCOPE,
} from './scopes.js'
import { toolSurfaceOf } from './tool-surface.js'
import { MCP_APP_VERIFY_PATH } from './tools/render/app-options.js'
import { UI_EXTENSION_ID } from './tools/render/ui-meta.js'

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

const collections = {
  posts: defineCollection({
    name: 'posts',
    titleField: 'title',
    publishable: true,
    fields: z.object({
      title: field.string(),
      slug: field.string({ index: 'unique' }),
    }),
  }),
  links: defineCollection({
    name: 'links',
    titleField: 'title',
    sortable: true,
    fields: z.object({ title: field.string() }),
  }),
  topics: defineCollection({
    name: 'topics',
    titleField: 'title',
    parentField: 'parent',
    fields: z.object({
      title: field.string(),
      parent: reference('topics', { index: true }),
    }),
  }),
}

const VALID = 'valid-token'
const READ = 'read-token'
const NARROW = 'narrow-token'
const ADMIN = 'admin-token'
const REFUSED = 'refused-token'
const REFUSED_LIST = 'refused-list-token'
const KEPT = 'kept-token'
const UNEXCHANGED = 'unexchanged-token'
const UNEXCHANGED_LIST = 'unexchanged-list-token'

const verifier = stubVerifier({
  [VALID]: [...MCP_REQUIRED_SCOPES, CONTENT_WRITE_SCOPE, ASSET_WRITE_SCOPE],
  [READ]: [...MCP_REQUIRED_SCOPES],
  [NARROW]: ['content:read_published'],
  [ADMIN]: [...MCP_REQUIRED_SCOPES, USER_MANAGE_SCOPE, AUDIT_READ_SCOPE],
  [REFUSED]: [...MCP_REQUIRED_SCOPES],
  [REFUSED_LIST]: [...MCP_REQUIRED_SCOPES],
  [KEPT]: [...MCP_REQUIRED_SCOPES],
  [UNEXCHANGED]: [...MCP_REQUIRED_SCOPES],
  [UNEXCHANGED_LIST]: [...MCP_REQUIRED_SCOPES],
})

const APP = {
  url: 'https://app.example.com/mcp-app',
  editorUrl: 'https://app.example.com/editor',
  secret: 'spec-secret-long-enough',
}

function grantableScopes(scopes: string[] | null) {
  return exchanging(() =>
    Promise.resolve(
      Response.json({ data: { currentGrantableScopes: scopes } }),
    ),
  )
}

const unauthenticated = () =>
  Promise.resolve(
    Response.json({
      errors: [
        {
          message: 'Invalid or expired access token',
          extensions: { code: 'UNAUTHENTICATED' },
        },
      ],
    }),
  )

const refusedGrant = () =>
  Response.json({ error: 'invalid_grant' }, { status: 400 })

const exchangeRefused = exchanging(unauthenticated, refusedGrant)

/** The backend refuses every backend token, and the authorization server exchanges only once, as when a grant is revoked after the exchange. */
function revokedAfterExchange() {
  let exchanged = false
  return exchanging(unauthenticated, (body) => {
    if (exchanged) return refusedGrant()
    exchanged = true
    return exchangedToken(body)
  })
}

function createHandler(options: ConnectOptions = {}) {
  return createMcpRouteHandler({
    schemaRegistry,
    collections,
    assetMetadataSchema: z.object({ credit: z.string().optional() }),
    ...ROUTE_OPTIONS,
    verifier,
    fetchFn: grantableScopes(null),
    ...options,
  })
}

const PING = { jsonrpc: '2.0', id: 1, method: 'ping' }

function post(
  handler: ReturnType<typeof createHandler>,
  token?: string,
  message: object = PING,
) {
  return handler(
    new Request(RESOURCE, {
      method: 'POST',
      headers: {
        host: HOST,
        'content-type': 'application/json',
        accept: 'application/json, text/event-stream',
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(message),
    }),
  )
}

interface ConnectOptions {
  app?: typeof APP
  fetchFn?: typeof fetch
  requiredScopes?: readonly string[]
  collections?: CollectionRegistry
  assetMetadataSchema?: z.ZodObject
  resource?: string
}

function connect(token: string, options: ConnectOptions = {}) {
  return connectClient(createHandler(options), token)
}

it('authorization: rejects a request without a token', async () => {
  const response = await post(createHandler())
  expect(response.status).toBe(401)
})

it('authorization: advertises the protected resource metadata URL in the challenge', async () => {
  const response = await post(createHandler())
  expect(response.headers.get('www-authenticate')).toContain(
    'resource_metadata="https://app.example.com/.well-known/oauth-protected-resource/api/mcp"',
  )
})

it('authorization: asks only for the read scopes and a refresh token up front', async () => {
  const response = await post(createHandler())
  expect(response.headers.get('www-authenticate')).toContain(
    `scope="${initialScopes(MCP_REQUIRED_SCOPES).join(' ')}"`,
  )
})

it.each(['edit_document', 'patch_collection_item'])(
  'authorization: asks for the scopes %s needs when it is first called',
  async (name) => {
    const response = await post(createHandler(), READ, {
      jsonrpc: '2.0',
      id: 2,
      method: 'tools/call',
      params: { name, arguments: {} },
    })
    expect(response.status).toBe(403)
    const challenge = response.headers.get('www-authenticate')
    expect(challenge).toContain('error="insufficient_scope"')
    expect(challenge).toContain('DPoP error="insufficient_scope"')
    expect(challenge).toContain(
      `scope="${[...MCP_REQUIRED_SCOPES, CONTENT_WRITE_SCOPE].join(' ')}"`,
    )
  },
)

it('authorization: asks for the write scope of the tree manage_tree changes, not for a listing', async () => {
  const manageTree = (args: object) =>
    post(createHandler(), READ, {
      jsonrpc: '2.0',
      id: 3,
      method: 'tools/call',
      params: { name: 'manage_tree', arguments: args },
    })

  const write = await manageTree({
    tree: 'asset',
    action: 'rename',
    node: 'a',
    name: 'x',
  })
  expect(write.status).toBe(403)
  expect(write.headers.get('www-authenticate')).toContain(
    `scope="${[...MCP_REQUIRED_SCOPES, ASSET_WRITE_SCOPE].join(' ')}"`,
  )

  const purge = await manageTree({ tree: 'asset', action: 'empty_trash' })
  expect(purge.status).toBe(403)

  const list = await manageTree({ tree: 'asset', action: 'list' })
  expect(list.status).toBe(200)
  const trash = await manageTree({ tree: 'asset', action: 'trash' })
  expect(trash.status).toBe(200)
})

it('authorization: answers the next request of a token the backend refused with a 401, so the client re-authenticates', async () => {
  const handler = createHandler({ fetchFn: revokedAfterExchange() })
  const call = await post(handler, REFUSED, {
    jsonrpc: '2.0',
    id: 4,
    method: 'tools/call',
    params: {
      name: 'manage_tree',
      arguments: { tree: 'asset', action: 'list' },
    },
  })
  expect(await call.text()).toContain('Re-authenticate')

  const next = await post(handler, REFUSED)
  expect(next.status).toBe(401)
  expect(next.headers.get('www-authenticate')).toContain(
    'error="invalid_token"',
  )
  expect((await post(handler, VALID)).status).toBe(200)
})

it('authorization: answers a tool listing whose token the backend refused with a 401 at once', async () => {
  const response = await post(
    createHandler({ fetchFn: revokedAfterExchange() }),
    REFUSED_LIST,
    {
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/list',
    },
  )
  expect(response.status).toBe(401)
  expect(response.headers.get('www-authenticate')).toContain(
    'error="invalid_token"',
  )
})

it('authorization: keeps a token whose backend credential the backend refuses while it still exchanges', async () => {
  const exchange = vi.fn(exchangedToken)
  const handler = createHandler({
    fetchFn: exchanging(unauthenticated, exchange),
  })
  const call = await post(handler, KEPT, {
    jsonrpc: '2.0',
    id: 8,
    method: 'tools/call',
    params: {
      name: 'manage_tree',
      arguments: { tree: 'asset', action: 'list' },
    },
  })
  expect(await call.text()).toContain('Re-authenticate')
  expect(exchange).toHaveBeenCalledTimes(2)
  expect((await post(handler, KEPT)).status).toBe(200)
})

it('authorization: answers the next request of a token the authorization server no longer exchanges with a 401', async () => {
  const handler = createHandler({ fetchFn: exchangeRefused })
  const call = await post(handler, UNEXCHANGED, {
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: {
      name: 'manage_tree',
      arguments: { tree: 'asset', action: 'list' },
    },
  })
  expect(await call.text()).toContain('Re-authenticate')
  expect((await post(handler, UNEXCHANGED)).status).toBe(401)
})

it('authorization: answers a tool listing whose token the authorization server no longer exchanges with a 401 at once', async () => {
  const response = await post(
    createHandler({ fetchFn: exchangeRefused }),
    UNEXCHANGED_LIST,
    { jsonrpc: '2.0', id: 7, method: 'tools/list' },
  )
  expect(response.status).toBe(401)
})

it('authorization: requires the scopes a deployment adds and builds the tool schemes on them', async () => {
  const requiredScopes = endpointScopes([CONTENT_WRITE_SCOPE])
  const refused = await post(createHandler({ requiredScopes }), READ)
  expect(refused.status).toBe(403)
  expect(refused.headers.get('www-authenticate')).toContain(
    `scope="${initialScopes(requiredScopes).join(' ')}"`,
  )

  const client = await connect(VALID, { requiredScopes })
  const { tools } = await client.listTools()
  const manageTree = tools.find((tool) => tool.name === 'manage_tree')
  expect(manageTree?._meta?.['securitySchemes']).toEqual([
    { type: 'oauth2', scopes: requiredScopes },
    { type: 'oauth2', scopes: [...requiredScopes, ASSET_WRITE_SCOPE] },
  ])
  await client.close()
})

it('authorization: enforces only the required scopes', async () => {
  const response = await post(createHandler(), VALID)
  expect(response.status).not.toBe(403)
})

it('authorization: rejects an unknown token', async () => {
  const response = await post(createHandler(), 'nope')
  expect(response.status).toBe(401)
})

it('authorization: rejects a token missing the required scope', async () => {
  const response = await post(createHandler(), NARROW)
  expect(response.status).toBe(403)
  expect(response.headers.get('www-authenticate')).toContain(
    'insufficient_scope',
  )
})

it('authorization: accepts a Host header carrying the resource port', async () => {
  const handler = createMcpRouteHandler({
    schemaRegistry,
    ...ROUTE_OPTIONS,
    resource: 'http://localhost:3000/api/mcp',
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

it('authorization: rejects a host outside the allowlist', async () => {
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

it('CORS: answers preflight without authentication', async () => {
  const response = await createHandler()(
    new Request(RESOURCE, {
      method: 'OPTIONS',
      headers: { host: HOST, origin: 'https://inspector.example' },
    }),
  )
  expect(response.status).toBe(204)
  expect(response.headers.get('access-control-allow-origin')).toBe('*')
  expect(
    response.headers.get('access-control-allow-headers')?.split(','),
  ).toEqual(
    expect.arrayContaining([
      'authorization',
      'dpop',
      'traceparent',
      'tracestate',
    ]),
  )
})

it('CORS: makes the challenge readable cross-origin', async () => {
  const response = await post(createHandler())
  expect(response.status).toBe(401)
  expect(response.headers.get('access-control-allow-origin')).toBe('*')
  expect(
    response.headers.get('access-control-expose-headers')?.split(','),
  ).toContain('www-authenticate')
})

it('CORS: exposes session and tracing headers to browser clients', async () => {
  const response = await post(createHandler(), VALID)
  expect(response.headers.get('access-control-expose-headers')).toBe(
    'mcp-session-id,www-authenticate,x-trace-id,x-span-id',
  )
})

it('server identity: advertises the brand icons to a connected client', async () => {
  expect((await connect(VALID)).getServerVersion()?.icons).toEqual([
    ...BLOCKS_MCP_ICONS,
  ])
})

const envelope = (
  protocolVersion: string,
  capabilities: Record<string, unknown> | null = {},
) => ({
  [PROTOCOL_VERSION_META_KEY]: protocolVersion,
  [CLIENT_CAPABILITIES_META_KEY]: capabilities,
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

async function toolsList(
  protocolVersion?: string,
  capabilities?: Record<string, unknown> | null,
  options?: ConnectOptions,
) {
  const modern = protocolVersion !== undefined
  const response = await postRpc(
    createHandler(options),
    'tools/list',
    modern ? { _meta: envelope(protocolVersion, capabilities) } : undefined,
    modern
      ? { 'mcp-method': 'tools/list', 'mcp-protocol-version': protocolVersion }
      : undefined,
  )
  return { status: response.status, body: await response.text() }
}

it('protocol revisions: serves a 2026-07-28 envelope request', async () => {
  const { status, body } = await toolsList('2026-07-28')
  expect(status).toBe(200)
  expect(body).toContain('list_components')
})

it('protocol revisions: rejects an envelope naming an unsupported revision', async () => {
  const { body } = await toolsList('1999-01-01')
  expect(body).not.toContain('list_components')
  expect(body).toContain('error')
})

it('protocol revisions: still serves a claim-less 2025-era request', async () => {
  const { status, body } = await toolsList()
  expect(status).toBe(200)
  expect(body).toContain('list_components')
})

function describeComponent(client: Client, args: DescribeComponentInput) {
  return client.callTool({ name: 'describe_component', arguments: args })
}

const FULL_TOOL_SURFACE = [
  'create_collection_items',
  'create_document',
  'create_variant',
  'delete_collection_item',
  'describe_asset_metadata',
  'describe_collections',
  'describe_component',
  'edit_document',
  'find_assets',
  'find_collection_items',
  'find_documents',
  'find_usages',
  'finish_asset_upload',
  'get_collection_item',
  'get_document',
  'get_document_nodes',
  'list_collections',
  'list_components',
  'list_document_types',
  'manage_tree',
  'move_collection_item',
  'patch_collection_item',
  'publish_collection_item',
  'purge_collection_items',
  'restore_collection_item',
  'unpublish_collection_item',
  'update_asset',
  'update_variant',
  'upload_asset',
]

it('tools: exposes the full tool surface', async () => {
  const client = await connect(VALID)
  const { tools } = await client.listTools()
  expect(tools.map((tool) => tool.name).toSorted()).toEqual(FULL_TOOL_SURFACE)
  await client.close()
})

function openObjects(schema: unknown, path = ''): string[] {
  if (Array.isArray(schema)) {
    return schema.flatMap((item, index) =>
      openObjects(item, `${path}/${index}`),
    )
  }
  if (!isPlainObject(schema)) return []
  const { properties, additionalProperties } = schema
  const declares = isPlainObject(properties) && !isEmptyObject(properties)
  return [
    ...(declares && additionalProperties !== false ? [path || '/'] : []),
    ...Object.entries(schema).flatMap(([key, value]) =>
      openObjects(value, `${path}/${key}`),
    ),
  ]
}

async function openInputs(client: Client) {
  const { tools } = await client.listTools()
  await client.close()
  return tools.flatMap((tool) =>
    openObjects(tool.inputSchema).map((path) => `${tool.name}${path}`),
  )
}

it('tools: every input schema refuses the keys it does not declare', async () => {
  expect(await openInputs(await connect(VALID, { app: APP }))).toEqual([])
  expect(await openInputs(await connect(ADMIN))).toEqual([])
})

it('tools: lists the collection tools before the app defines a collection, and refuses their calls', async () => {
  const client = await connect(VALID, { collections: {} })
  const { tools } = await client.listTools()
  expect(tools.map((tool) => tool.name).toSorted()).toEqual(FULL_TOOL_SURFACE)

  expect(
    await client.callTool({ name: 'list_collections', arguments: {} }),
  ).toMatchObject({ structuredContent: { collections: [] } })
  const result = await client.callTool({
    name: 'describe_collections',
    arguments: { names: ['posts'] },
  })
  expect(result).toMatchObject({
    isError: true,
    content: [
      { text: expect.stringContaining('defines no collection this tool') },
    ],
  })
  await client.close()
})

it('tools: tells listening clients when a rebuilt handler serves other tools', () => {
  const resource = `${RESOURCE}-rebuilt`
  createHandler({ resource, collections: {} })
  const events: ServerEvent[] = []
  toolSurfaceOf(resource).bus.subscribe((event) => events.push(event))

  createHandler({ resource, collections: {} })
  expect(events).toEqual([])
  createHandler({ resource })
  expect(events).toHaveLength(1)
  createHandler({
    resource,
    assetMetadataSchema: z.object({ alt: z.string() }),
  })
  expect(events).toEqual([
    { kind: 'tools_list_changed' },
    { kind: 'tools_list_changed' },
  ])
})

const hotels = defineLookup({ name: 'hotels', value: z.string() })

it.each<{
  owner: string
  schemaRegistry: SchemaRegistry
  collections?: CollectionRegistry
}>([
  {
    owner: 'a component',
    schemaRegistry: {
      offer: defineComponent({
        type: 'offer',
        props: field.object({ hotel: field.lookup(hotels) }),
      }),
    },
  },
  {
    owner: 'a collection',
    schemaRegistry: {},
    collections: {
      offers: defineCollection({
        name: 'offers',
        titleField: 'title',
        fields: z.object({
          title: field.string(),
          hotel: field.lookup(hotels),
        }),
      }),
    },
  },
])(
  'tools: search_lookup answers for lookups $owner uses',
  async ({ owner: _owner, ...registries }) => {
    const client = await connectClient(
      createMcpRouteHandler({
        ...registries,
        lookups: createLookupRegistry([
          defineLookupResolver(hotels, {
            search: async (query) => [
              { value: query, label: `Hotel ${query}` },
            ],
            resolve: async () => [],
          }),
        ]),
        ...ROUTE_OPTIONS,
        verifier,
        fetchFn: grantableScopes(null),
      }),
      READ,
    )
    const result = await client.callTool({
      name: 'search_lookup',
      arguments: { lookup: 'hotels', query: 'cal' },
    })
    expect(result.structuredContent).toEqual({
      options: [{ value: 'cal', label: 'Hotel cal' }],
      complete: false,
    })
    expect(await openInputs(client)).toEqual([])
  },
)

it('tools: lists the tools the caller could obtain, naming the scopes they need', async () => {
  const client = await connect(READ, {
    fetchFn: grantableScopes([...MCP_REQUIRED_SCOPES, CONTENT_WRITE_SCOPE]),
  })
  const { tools } = await client.listTools()
  const editDocument = tools.find((tool) => tool.name === 'edit_document')
  expect(editDocument?._meta?.['securitySchemes']).toEqual([
    {
      type: 'oauth2',
      scopes: [...MCP_REQUIRED_SCOPES, CONTENT_WRITE_SCOPE],
    },
  ])
  const manageTree = tools.find((tool) => tool.name === 'manage_tree')
  expect(manageTree?._meta?.['securitySchemes']).toContainEqual({
    type: 'oauth2',
    scopes: [...MCP_REQUIRED_SCOPES],
  })
  expect(tools.map((tool) => tool.name)).not.toContain('list_users')
  await client.close()
})

it('tools: adds the account tools only for a user:manage token', async () => {
  const admin = await connect(ADMIN)
  const adminTools = (await admin.listTools()).tools.map((tool) => tool.name)
  expect(adminTools).toEqual(
    expect.arrayContaining(['list_users', 'invite_user', 'set_user_role']),
  )
  expect(adminTools).not.toContain('create_document')
  await admin.close()

  const editor = await connect(VALID)
  const editorTools = (await editor.listTools()).tools.map((tool) => tool.name)
  expect(editorTools).not.toContain('list_users')
  await editor.close()
})

it('tools: adds the audit log only for an audit:read token', async () => {
  const admin = await connect(ADMIN)
  const adminTools = (await admin.listTools()).tools.map((tool) => tool.name)
  expect(adminTools).toContain('list_audit_log')
  await admin.close()

  const editor = await connect(VALID)
  const editorTools = (await editor.listTools()).tools.map((tool) => tool.name)
  expect(editorTools).not.toContain('list_audit_log')
  await editor.close()
})

it('tools: declares an output schema for every tool', async () => {
  const client = await connect(VALID)
  const { tools } = await client.listTools()

  expect(
    tools.filter((tool) => !tool.outputSchema).map((tool) => tool.name),
  ).toEqual([])
  await client.close()
})

it('tools: keeps every description within what a client shows unabridged', async () => {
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

it('tools: returns summaries from list_components, without prop schemas', async () => {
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

it('tools: returns the full projection from describe_component', async () => {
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

it('tools: describes several types in one call, in the order asked', async () => {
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

it('tools: describes a repeated type once', async () => {
  const client = await connect(VALID)
  const result = await describeComponent(client, { types: ['hero', 'hero'] })
  expect(
    (result.structuredContent as { components: unknown[] }).components,
  ).toHaveLength(1)
  await client.close()
})

it('tools: advertises server instructions on the handshake', async () => {
  const client = await connect(VALID)
  expect(client.getInstructions()).toContain('describe_component')
  await client.close()
})

it('tools: names the known types when asked to describe an unknown component', async () => {
  const client = await connect(VALID)
  const result = await describeComponent(client, { types: ['nope'] })
  expect(result.isError).toBe(true)
  expect(JSON.stringify(result.content)).toContain('hero')
  await client.close()
})

it('tools: refuses the whole call when one type of several is unknown', async () => {
  const client = await connect(VALID)
  const result = await describeComponent(client, { types: ['hero', 'nope'] })
  expect(result.isError).toBe(true)
  expect(JSON.stringify(result.content)).toContain('nope')
  await client.close()
})

it('capabilities: advertises the client credentials authorization extension', async () => {
  const client = await connect(VALID)
  expect(
    client.getServerCapabilities()?.extensions?.[CLIENT_CREDENTIALS_EXTENSION],
  ).toEqual({})
  await client.close()
})

it('MCP Apps: hides the preview surface until an app is mounted', async () => {
  const client = await connect(VALID)
  const { tools } = await client.listTools()
  expect(tools.map((tool) => tool.name)).not.toContain('render_document')
  expect(client.getServerCapabilities()?.resources).toBeUndefined()
  await client.close()
})

it('MCP Apps: binds the render tools to the preview resource', async () => {
  const client = await connect(VALID, { app: APP })
  const { tools } = await client.listTools()
  const byName = new Map(tools.map((tool) => [tool.name, tool]))
  expect(byName.get('render_document')?._meta).toMatchObject({
    ui: { resourceUri: 'ui://rblocks/preview', visibility: ['model', 'app'] },
  })
  expect(byName.get('preview_component')?._meta).toMatchObject({
    ui: { resourceUri: 'ui://rblocks/preview' },
  })
  expect(byName.get('read_render_snapshot')?._meta).toMatchObject({
    ui: { visibility: ['app'] },
  })
  expect(byName.get('read_render_lists')?._meta).toMatchObject({
    ui: { visibility: ['app'] },
  })
  expect(byName.get('preview_nonce')?._meta).toMatchObject({
    ui: { visibility: ['app'] },
  })
  await client.close()
})

const WITH_UI = { extensions: { [UI_EXTENSION_ID]: {} } }

const LINK_TOOLS = ['render_document', 'preview_component']
const VIEW_TOOLS = [
  'refresh_render_target',
  'read_render_snapshot',
  'read_render_lists',
  'read_render_assets',
  'preview_nonce',
  'screenshot_preview',
  'read_preview_screenshot',
  'claim_preview_screenshot',
  'submit_preview_screenshot',
]

async function previewTools(capabilities?: Record<string, unknown>) {
  const { body } = await toolsList(capabilities && '2026-07-28', capabilities, {
    app: APP,
  })
  return [...LINK_TOOLS, ...VIEW_TOOLS].filter((name) =>
    body.includes(`"name":"${name}"`),
  )
}

it('MCP Apps: lists the tools a view needs unless the client declares capabilities without MCP Apps', async () => {
  const all = [...LINK_TOOLS, ...VIEW_TOOLS]
  expect(await previewTools({ roots: {} })).toEqual(LINK_TOOLS)
  expect(await previewTools(WITH_UI)).toEqual(all)
  expect(await previewTools()).toEqual(all)
})

it('MCP Apps: leaves a malformed capabilities declaration to the SDK', async () => {
  expect((await toolsList('2026-07-28', null)).status).toBe(400)
})

it('MCP Apps: issues nonces the verify handler accepts', async () => {
  const client = await connect(VALID, { app: APP })
  const result = await client.callTool({ name: 'preview_nonce' })
  const { nonce } = result.structuredContent as { nonce: string }
  const url = `https://app.example.com${MCP_APP_VERIFY_PATH}?n=`
  const status = async (app: typeof APP, query: string) =>
    (await createMcpAppVerifyHandler(app)(new Request(url + query))).status
  expect(await status(APP, encodeURIComponent(nonce))).toBe(204)
  expect(await status(APP, 'forged')).toBe(403)
  expect(
    await status(
      { ...APP, secret: 'another-secret-long-enough' },
      encodeURIComponent(nonce),
    ),
  ).toBe(403)
  await client.close()
})

it('MCP Apps: refuses a short app secret', () => {
  expect(() => createHandler({ app: { ...APP, secret: 'short' } })).toThrow(
    'at least 16 characters',
  )
})

it('MCP Apps: serves the preview shell as an MCP Apps resource framing the app', async () => {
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

it('MCP Apps: refuses an app URL that is not http(s)', () => {
  expect(() =>
    createHandler({ app: { ...APP, url: 'javascript:alert(1)' } }),
  ).toThrow('must be http(s)')
})
