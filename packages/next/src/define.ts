import 'server-only'
import type { ServiceWorkerOptions } from '@rblocks/core/app'
import type {
  ComponentRegistry,
  ResolveAction,
  SchemaRegistry,
} from '@rblocks/core/cms'
import type { ResolverFailure } from '@rblocks/core/cms/static'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type { McpEndpointsOptions } from '@rblocks/mcp'

import { deriveSchemaRegistry } from '@rblocks/core/cms'

import type { Paths, PathsInput } from './paths.js'
import type { DocumentHrefResolver } from './routing.js'

import { registerApp } from './apps.js'
import { parseEnv, type Env } from './env.js'
import { resolvePaths } from './paths.js'
import { DEFAULT_HOME_SLUG, documentHrefResolver } from './routing.js'

export type McpOptions = Pick<
  McpEndpointsOptions,
  'resourceName' | 'uploadAllowedHosts' | 'serverInfo' | 'allowedHosts'
> & { watchdogMs?: number }

export type AssetMetadataSchema = NonNullable<
  McpEndpointsOptions['assetMetadataSchema']
>

export type DegradedReporter = (
  scope: string,
  failures: ResolverFailure[],
) => void

export interface AppOptions<
  TSchemas extends SchemaRegistry,
  TDocs extends DocumentTypeRegistry,
> {
  componentRegistry: ComponentRegistry<TSchemas>
  documentTypeRegistry: TDocs
  resolve: ResolveAction
  id?: string
  schemaRegistry?: TSchemas
  assetMetadataSchema?: AssetMetadataSchema
  paths?: PathsInput
  homeSlug?: string
  resolveDocumentHref?: DocumentHrefResolver
  mcp?: McpOptions
  onDegraded?: DegradedReporter
}

export interface App<
  TSchemas extends SchemaRegistry = SchemaRegistry,
  TDocs extends DocumentTypeRegistry = DocumentTypeRegistry,
> {
  id: string
  env: Env
  paths: Paths
  mcpResource: string
  homeSlug: string
  componentRegistry: ComponentRegistry<TSchemas>
  schemaRegistry: TSchemas
  documentTypeRegistry: TDocs
  resolve: ResolveAction
  assetMetadataSchema: AssetMetadataSchema | undefined
  resolveDocumentHref: DocumentHrefResolver
  mcp: McpOptions
  serviceWorker: ServiceWorkerOptions
  onDegraded: DegradedReporter
}

const logDegraded: DegradedReporter = (scope, failures) => {
  console.error(`[rblocks] ${scope} degraded:`, failures)
}

function serviceWorkerOptions(
  mode: Env['BLOCKS_EDITOR_SW'],
  scope: string,
): ServiceWorkerOptions {
  const enabled =
    mode === 'on' ||
    (mode === 'production' && process.env.NODE_ENV === 'production')
  return { url: '/sw.js', scope, enabled }
}

export function defineApp<
  TSchemas extends SchemaRegistry,
  TDocs extends DocumentTypeRegistry,
>(options: AppOptions<TSchemas, TDocs>) {
  const env = parseEnv()
  const paths = resolvePaths(options.paths)
  const homeSlug = options.homeSlug ?? DEFAULT_HOME_SLUG
  const server: App<TSchemas, TDocs> = {
    id: options.id ?? 'default',
    env,
    paths,
    mcpResource:
      env.BLOCKS_MCP_RESOURCE ?? new URL(paths.mcp, env.BLOCKS_SELF_URL).href,
    homeSlug,
    componentRegistry: options.componentRegistry,
    schemaRegistry:
      options.schemaRegistry ?? deriveSchemaRegistry(options.componentRegistry),
    documentTypeRegistry: options.documentTypeRegistry,
    resolve: options.resolve,
    assetMetadataSchema: options.assetMetadataSchema,
    resolveDocumentHref:
      options.resolveDocumentHref ?? documentHrefResolver(homeSlug),
    mcp: options.mcp ?? {},
    serviceWorker: serviceWorkerOptions(env.BLOCKS_EDITOR_SW, paths.editor),
    onDegraded: options.onDegraded ?? logDegraded,
  }
  registerApp(server)
  return server
}
