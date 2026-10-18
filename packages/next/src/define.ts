import 'server-only'
import type { RegistryInput, ServiceWorkerOptions } from '@rblocks/core/app'
import type { Messages } from '@rblocks/core/app/intl'
import type {
  ComponentRegistry,
  ResolveAction,
  SchemaRegistry,
} from '@rblocks/core/cms'
import type { ResolverFailure } from '@rblocks/core/cms/static'
import type {
  CollectionRegistry,
  DocumentTypeRegistry,
  LookupResolver,
} from '@rblocks/core/schema'
import type { McpEndpointsOptions } from '@rblocks/mcp'

import { defaultLocaleContext } from '@rblocks/core/app/intl/server'
import { resolveRegistryInput } from '@rblocks/core/app/registry'
import {
  assertRegistryKeys,
  deriveSchemaRegistry,
  type RegistryKeys,
} from '@rblocks/core/cms'
import {
  buildContentIndexSpec,
  type ContentIndexSpec,
} from '@rblocks/core/cms/index-spec'
import {
  createLookupRegistry,
  type LookupRegistry,
  missingLookups,
} from '@rblocks/core/cms/lookups'
import { documentFieldProblems } from '@rblocks/core/cms/resolvers'
import { misfiledEntries } from '@rblocks/core/internal/utils/index-by-name.js'
import { logger } from '@rblocks/core/logger'

import type { Paths, PathsInput } from './paths.js'
import type { DocumentHrefResolver } from './routing.js'

import { DEFAULT_APP_ID, registerApp } from './apps.js'
import { parseEnv, type Env } from './env.js'
import { assertIndexSpecFits, scheduleIndexSpecSync } from './index-sync.js'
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
  TCollections extends CollectionRegistry = CollectionRegistry,
> {
  componentRegistry: RegistryInput<ComponentRegistry<TSchemas>>
  documentTypeRegistry: RegistryInput<TDocs>
  /** Collections managed in the editor, keyed by their `name`. */
  collections?: RegistryInput<TCollections>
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
  /** Enables editor preview routes. Set BLOCKS_PREVIEW_SECRET or pass a secret of at least 32 characters. */
  preview?: boolean | { secret: string }
}

export interface App<
  TSchemas extends SchemaRegistry = SchemaRegistry,
  TDocs extends DocumentTypeRegistry = DocumentTypeRegistry,
  TCollections extends CollectionRegistry = CollectionRegistry,
> {
  id: string
  env: Env
  paths: Paths
  mcpResource: string
  componentRegistry: ComponentRegistry<TSchemas>
  schemaRegistry: TSchemas
  documentTypeRegistry: TDocs
  collections: TCollections
  /** Searchable and indexed paths derived from the schemas, synced to the backend. */
  indexSpec: ContentIndexSpec
  resolve: ResolveAction
  lookups: LookupRegistry
  assetMetadataSchema: AssetMetadataSchema | undefined
  resolveDocumentHref: DocumentHrefResolver | undefined
  mcp: McpOptions
  serviceWorker: ServiceWorkerOptions
  onDegraded: DegradedReporter
  preview: { secret: string } | null
}

const logDegraded: DegradedReporter = (scope, failures) => {
  logger.error({ scope, failures, component: 'render' }, 'Content degraded')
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
  collections: CollectionRegistry,
) {
  const schemas = {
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
    ...Object.fromEntries(
      Object.entries(collections).map(([name, collection]) => [
        `${name} collection`,
        collection.fields,
      ]),
    ),
  }
  const registry = createLookupRegistry(lookups)
  const missing = missingLookups(registry, schemas)
  if (missing.length > 0) {
    throw new Error(
      `@rblocks/next: lookups without a resolver:\n${missing.join('\n')}\nPass their resolvers to defineApp({ lookups }).`,
    )
  }
  return registry
}

function assertDocumentFields({
  schemaRegistry,
  documentTypeRegistry,
  indexSpec,
}: Pick<App, 'schemaRegistry' | 'documentTypeRegistry' | 'indexSpec'>) {
  const problems = documentFieldProblems(
    Object.values(schemaRegistry),
    documentTypeRegistry,
    indexSpec,
  )
  if (problems.length > 0) {
    throw new Error(
      `@rblocks/next: document fields that do not fit the document types:\n${problems.map((problem) => `- ${problem}`).join('\n')}`,
    )
  }
}

function assertCollectionKeys(collections: CollectionRegistry) {
  const misfiled = misfiledEntries(collections, (collection) => collection.name)
  if (misfiled.length > 0) {
    throw new Error(
      `@rblocks/next: register each collection under its name: ${misfiled.map(([key, { name }]) => `"${key}" holds "${name}"`).join(', ')}.`,
    )
  }
  return collections
}

export function defineApp<
  TSchemas extends SchemaRegistry & RegistryKeys<TSchemas>,
  TDocs extends DocumentTypeRegistry,
  TCollections extends CollectionRegistry = Record<never, never>,
>(options: AppOptions<TSchemas, TDocs, TCollections>) {
  const env = parseEnv()
  const preview = options.preview
    ? {
        secret:
          typeof options.preview === 'object'
            ? options.preview.secret
            : (env.BLOCKS_PREVIEW_SECRET ?? ''),
      }
    : null
  if (preview && preview.secret.length < 32) {
    throw new Error(
      '@rblocks/next: preview requires BLOCKS_PREVIEW_SECRET (at least 32 characters) or preview.secret.',
    )
  }
  const paths = resolvePaths(options.paths)
  const ctx = defaultLocaleContext(options.messages)
  const componentRegistry = resolveRegistryInput(options.componentRegistry, ctx)
  const documentTypeRegistry = resolveRegistryInput(
    options.documentTypeRegistry,
    ctx,
  )
  const derivedSchemas = deriveSchemaRegistry(componentRegistry)
  const schemaRegistry = options.schemaRegistry
    ? assertRegistryKeys(resolveRegistryInput(options.schemaRegistry, ctx))
    : derivedSchemas
  const collections = assertCollectionKeys(
    resolveRegistryInput(options.collections ?? {}, ctx),
  ) as TCollections
  const id = options.id ?? DEFAULT_APP_ID
  const server: App<TSchemas, TDocs, TCollections> = {
    id,
    env,
    paths,
    mcpResource:
      env.BLOCKS_MCP_RESOURCE ?? new URL(paths.mcp, env.BLOCKS_SELF_URL).href,
    componentRegistry,
    schemaRegistry,
    documentTypeRegistry,
    collections,
    indexSpec: buildContentIndexSpec({
      components: schemaRegistry,
      documents: documentTypeRegistry,
      collections: Object.values(collections),
    }),
    resolve: options.resolve,
    lookups: registerLookups(
      options.lookups ?? [],
      schemaRegistry,
      documentTypeRegistry,
      collections,
    ),
    assetMetadataSchema: resolveRegistryInput(options.assetMetadataSchema, ctx),
    resolveDocumentHref: options.resolveDocumentHref,
    mcp: options.mcp ?? {},
    serviceWorker: serviceWorkerOptions(env.BLOCKS_EDITOR_SW, paths.editor),
    onDegraded: options.onDegraded ?? logDegraded,
    preview,
  }
  assertDocumentFields(server)
  assertIndexSpecFits(server)
  registerApp(server)
  scheduleIndexSpecSync(server)
  return server
}
