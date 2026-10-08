import 'server-only'
import type { RegistryInput, ServiceWorkerOptions } from '@rblocks/core/app'
import type { Messages } from '@rblocks/core/app/intl'
import type {
  ComponentRegistry,
  ResolveAction,
  SchemaRegistry,
} from '@rblocks/core/cms'
import type { ResolverFailure } from '@rblocks/core/cms/static'
import type { DocumentTypeRegistry, LookupResolver } from '@rblocks/core/schema'
import type { McpEndpointsOptions } from '@rblocks/mcp'

import { defaultLocaleContext } from '@rblocks/core/app/intl/server'
import { resolveRegistryInput } from '@rblocks/core/app/registry'
import { deriveSchemaRegistry } from '@rblocks/core/cms'
import {
  createLookupRegistry,
  type LookupRegistry,
  missingLookups,
} from '@rblocks/core/cms/lookups'

import type { Paths, PathsInput } from './paths.js'
import type { DocumentHrefResolver } from './routing.js'

import { registerApp } from './apps.js'
import { parseEnv, type Env } from './env.js'
import { resolvePaths } from './paths.js'

export type McpOptions = Pick<
  McpEndpointsOptions,
  | 'resourceName'
  | 'uploadAllowedHosts'
  | 'serverInfo'
  | 'allowedHosts'
  | 'requiredScopes'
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
  componentRegistry: RegistryInput<ComponentRegistry<TSchemas>>
  documentTypeRegistry: RegistryInput<TDocs>
  resolve: ResolveAction
  /** Implementations of the lookups the schemas use; editor forms and MCP search them through the app. */
  lookups?: readonly LookupResolver[]
  id?: string
  schemaRegistry?: RegistryInput<TSchemas>
  /** Default-locale catalog the registry factories format with on the server. */
  messages?: Messages
  assetMetadataSchema?: RegistryInput<AssetMetadataSchema>
  paths?: PathsInput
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
  componentRegistry: ComponentRegistry<TSchemas>
  schemaRegistry: TSchemas
  documentTypeRegistry: TDocs
  resolve: ResolveAction
  lookups: LookupRegistry
  assetMetadataSchema: AssetMetadataSchema | undefined
  resolveDocumentHref: DocumentHrefResolver | undefined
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

function registerLookups(
  lookups: readonly LookupResolver[],
  schemaRegistry: SchemaRegistry,
  documentTypeRegistry: DocumentTypeRegistry,
) {
  const registry = createLookupRegistry(lookups)
  const missing = missingLookups(registry, {
    ...Object.fromEntries(
      Object.entries(schemaRegistry).map(([type, schema]) => [
        type,
        schema.props,
      ]),
    ),
    ...Object.fromEntries(
      Object.entries(documentTypeRegistry).map(([type, document]) => [
        `${type} meta`,
        document.meta,
      ]),
    ),
  })
  if (missing.length > 0) {
    throw new Error(
      `@rblocks/next: lookups without a resolver:\n${missing.join('\n')}\nPass their resolvers to defineApp({ lookups }).`,
    )
  }
  return registry
}

export function defineApp<
  TSchemas extends SchemaRegistry,
  TDocs extends DocumentTypeRegistry,
>(options: AppOptions<TSchemas, TDocs>) {
  const env = parseEnv()
  const paths = resolvePaths(options.paths)
  const ctx = defaultLocaleContext(options.messages)
  const componentRegistry = resolveRegistryInput(options.componentRegistry, ctx)
  const documentTypeRegistry = resolveRegistryInput(
    options.documentTypeRegistry,
    ctx,
  )
  const schemaRegistry = resolveRegistryInput(
    options.schemaRegistry ?? deriveSchemaRegistry(componentRegistry),
    ctx,
  )
  const server: App<TSchemas, TDocs> = {
    id: options.id ?? 'default',
    env,
    paths,
    mcpResource:
      env.BLOCKS_MCP_RESOURCE ?? new URL(paths.mcp, env.BLOCKS_SELF_URL).href,
    componentRegistry,
    schemaRegistry,
    documentTypeRegistry,
    resolve: options.resolve,
    lookups: registerLookups(
      options.lookups ?? [],
      schemaRegistry,
      documentTypeRegistry,
    ),
    assetMetadataSchema: resolveRegistryInput(options.assetMetadataSchema, ctx),
    resolveDocumentHref: options.resolveDocumentHref,
    mcp: options.mcp ?? {},
    serviceWorker: serviceWorkerOptions(env.BLOCKS_EDITOR_SW, paths.editor),
    onDegraded: options.onDegraded ?? logDegraded,
  }
  registerApp(server)
  return server
}
