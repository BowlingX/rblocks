import 'server-only'
import { createRevalidateRouteHandler } from '@rblocks/core/cms/cache-invalidation'
import { createLookupHandler } from '@rblocks/core/cms/lookups'
import { processShared } from '@rblocks/core/internal/utils/process-shared.js'
import {
  createExchangeState,
  createMcpEndpoints,
  createMemoryStores,
  createRedisStores,
} from '@rblocks/mcp'
import { revalidateTag } from 'next/cache'

import type { App } from '#define.js'

import { isWellKnownPath, SEGMENTS } from '#paths.js'
import { previewRoute } from '#preview/route.js'
import { previewEnabled } from '#preview/session.js'

import { createDiscoveryRoute } from './discovery.js'
import { createEditorSessionCheck } from './editor-session.js'

interface RouteContext {
  params: Promise<{ rblocks: string[] }>
}

type FetchHandler = (request: Request) => Response | Promise<Response>

interface Route {
  segment: string
  methods: string[]
  handle: FetchHandler
  prefix?: boolean
}

function mcpAppOptions(app: App) {
  const { env, paths, mcp } = app
  return {
    url:
      env.BLOCKS_MCP_APP_URL ?? new URL(paths.mcpApp, env.BLOCKS_SELF_URL).href,
    editorUrl: new URL(paths.editor, env.BLOCKS_SELF_URL).href,
    secret: env.BLOCKS_MCP_APP_SECRET,
    verifyPath: paths.mcpAppVerify,
    ...(mcp.watchdogMs === undefined ? {} : { watchdogMs: mcp.watchdogMs }),
  }
}

function mcpEndpoints(app: App) {
  const { env } = app
  return createMcpEndpoints({
    ...app.mcp,
    schemaRegistry: app.schemaRegistry,
    documentTypeRegistry: app.documentTypeRegistry,
    lookups: app.lookups,
    collections: app.collections,
    indexSpec: app.indexSpec,
    assetMetadataSchema: app.assetMetadataSchema,
    graphqlEndpoint: env.BLOCKS_GRAPHQL_URL,
    collabUrl: env.BLOCKS_COLLAB_URL,
    resource: app.mcpResource,
    authUrl: env.BLOCKS_AUTH_URL,
    issuer: env.BLOCKS_AUTH_ISSUER,
    backendUrl: env.BLOCKS_BASE_URL,
    exchangeClient: {
      clientId: env.BLOCKS_MCP_CLIENT_ID,
      clientSecret: env.BLOCKS_MCP_CLIENT_SECRET,
    },
    exchangeState: processShared(
      'mcp-exchange-state',
      { authUrl: env.BLOCKS_AUTH_URL, clientId: env.BLOCKS_MCP_CLIENT_ID },
      createExchangeState,
    ),
    stores: processShared(
      'mcp-stores',
      { url: env.BLOCKS_REDIS_URL },
      ({ url }) => (url ? createRedisStores(url) : createMemoryStores()),
    ),
    app: mcpAppOptions(app),
  })
}

function buildRoutes(app: App): Route[] {
  const { env } = app
  const endpoints = mcpEndpoints(app)
  const revalidate = createRevalidateRouteHandler({
    secret: env.BLOCKS_REVALIDATE_SECRET,
    revalidate: (tag) => revalidateTag(tag, { expire: 0 }),
  })
  return [
    ...(previewEnabled(app)
      ? [
          {
            segment: SEGMENTS.preview,
            methods: ['POST'],
            handle: previewRoute(app),
          },
        ]
      : []),
    {
      segment: SEGMENTS.mcp,
      methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      handle: endpoints.mcp,
    },
    {
      segment: SEGMENTS.mcpAppVerify,
      methods: ['GET'],
      handle: endpoints.appVerify,
    },
    {
      segment: SEGMENTS.protectedResource,
      methods: ['GET', 'OPTIONS'],
      handle: endpoints.protectedResource,
      prefix: true,
    },
    {
      segment: SEGMENTS.discovery,
      methods: ['GET'],
      handle: createDiscoveryRoute(app),
    },
    { segment: SEGMENTS.revalidate, methods: ['POST'], handle: revalidate },
    {
      segment: SEGMENTS.lookup,
      methods: ['POST'],
      handle: createLookupHandler(app.lookups, {
        authorize: createEditorSessionCheck(env),
      }),
    },
  ]
}

function matches(route: Route, segments: string[]) {
  return route.prefix
    ? segments[0] === route.segment
    : segments.join('/') === route.segment
}

function assertMounted(app: App, request: Request) {
  const { pathname } = new URL(request.url)
  const mounted =
    pathname.startsWith(`${app.paths.api}/`) || isWellKnownPath(pathname)
  if (!mounted) {
    throw new Error(
      `@rblocks/next: the API route handler answered ${pathname} but paths.api is ${app.paths.api}; move the route file or pass the same paths to defineApp and createNextConfig.`,
    )
  }
}

export function createRouteHandler(app: App) {
  const routes = buildRoutes(app)
  const handler = async (request: Request, { params }: RouteContext) => {
    assertMounted(app, request)
    const { rblocks: segments } = await params
    const route = routes.find((candidate) => matches(candidate, segments))
    if (!route) return new Response(null, { status: 404 })
    if (!route.methods.includes(request.method)) {
      return new Response(null, {
        status: 405,
        headers: { allow: route.methods.join(', ') },
      })
    }
    return route.handle(request)
  }
  return { GET: handler, POST: handler, DELETE: handler, OPTIONS: handler }
}
