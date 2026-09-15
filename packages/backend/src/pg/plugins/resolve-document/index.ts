import type {
  PgClient,
  PgCodecWithAttributes,
  PgExecutor,
  PgResource,
} from 'postgraphile/@dataplan/pg'

import { loadOneWithPgClient } from 'postgraphile/@dataplan/pg'
import { context, type Step } from 'postgraphile/grafast'
import { extendSchema } from 'postgraphile/utils'

import type {
  PageNodeResolvedDocumentArgs,
  QueryResolvePageArgs,
} from '#gql-types.js'
import type { TypedFieldArgs } from '#pg/types.js'

import { settingsHavePermission } from '#pg/claims.js'

import { resolveDocumentTypeDefs } from './resolve-document.typedefs.js'
import {
  resolveDocumentJson,
  resolvePathId,
  type ResolvedDocumentJson,
} from './sql.js'
import { requiredPermission, strategyFromArgs } from './strategy.js'

type RecordAttr = 'document_id' | 'id'

interface RecordStep {
  get(key: RecordAttr): Step<string | null>
}

type ResolveFieldEntry = readonly [
  documentId: string | null,
  at: PageNodeResolvedDocumentArgs['at'],
  variantId: PageNodeResolvedDocumentArgs['variantId'],
  publishedSymbols: PageNodeResolvedDocumentArgs['publishedSymbols'],
  settings: Record<string, string | undefined> | null,
]

async function resolveField<T>(
  client: PgClient,
  [documentId, at, variantId, publishedSymbols, settings]: ResolveFieldEntry,
  empty: T,
  project: (resolved: ResolvedDocumentJson) => T,
) {
  if (!documentId) return empty
  const strategy = strategyFromArgs(at, variantId, publishedSymbols)
  if (!settingsHavePermission(settings, requiredPermission(strategy))) {
    return empty
  }
  const resolved = await resolveDocumentJson(client, documentId, strategy)
  return resolved ? project(resolved) : empty
}

function makeFieldPlan<T>(
  executor: PgExecutor,
  empty: T,
  project: (resolved: ResolvedDocumentJson) => T,
  attr: RecordAttr,
) {
  return (
    $record: RecordStep,
    fieldArgs: TypedFieldArgs<PageNodeResolvedDocumentArgs>,
  ) =>
    loadOneWithPgClient(
      executor,
      [
        $record.get(attr),
        fieldArgs.getRaw('at'),
        fieldArgs.getRaw('variantId'),
        fieldArgs.getRaw('publishedSymbols'),
        context().get('pgSettings'),
      ],
      (client, batch) =>
        Promise.all(
          batch.map((entry) => resolveField(client, entry, empty, project)),
        ),
    )
}

function documentPlans(executor: PgExecutor, attr: RecordAttr) {
  return {
    resolvedDocument: makeFieldPlan<{
      root: ResolvedDocumentJson['root']
    } | null>(executor, null, (resolved) => ({ root: resolved.root }), attr),
    inlinedSymbolIds: makeFieldPlan<string[]>(
      executor,
      [],
      (resolved) => resolved.inlinedSymbolIds,
      attr,
    ),
  }
}

function resolveBySlugPath<R extends PgResource<string, PgCodecWithAttributes>>(
  executor: PgExecutor,
  resource: R | undefined,
  fieldName: string,
  resolveFunction: string,
) {
  if (!resource) throw new Error(`pgResource missing for ${fieldName}`)
  return (
    _$root: Step,
    fieldArgs: TypedFieldArgs<Pick<QueryResolvePageArgs, 'slugPath'>>,
  ) => {
    const $id = loadOneWithPgClient(
      executor,
      fieldArgs.getRaw('slugPath'),
      (client, slugPaths) =>
        Promise.all(
          slugPaths.map((s) => resolvePathId(client, s, resolveFunction)),
        ),
    )
    return resource.get({ id: $id })
  }
}

export const ResolveDocumentPlugin = extendSchema((build) => {
  const resources = build.input.pgRegistry.pgResources
  const documentTree = resources['document_tree']
  const symbolTree = resources['symbol_tree']
  const publishedTree = resources['published_tree']
  const executor = documentTree!.executor
  const treePlans = documentPlans(executor, 'document_id')

  return {
    typeDefs: resolveDocumentTypeDefs,
    objects: {
      Query: {
        plans: {
          resolvePublishedPage: resolveBySlugPath(
            executor,
            publishedTree,
            'resolvePublishedPage',
            'app_public.resolve_published_path',
          ),
          resolvePage: resolveBySlugPath(
            executor,
            documentTree,
            'resolvePage',
            'app_public.resolve_tree_path',
          ),
          resolvePublishedSymbol: resolveBySlugPath(
            executor,
            symbolTree,
            'resolvePublishedSymbol',
            'app_public.resolve_symbol_path',
          ),
          resolveSymbol: resolveBySlugPath(
            executor,
            symbolTree,
            'resolveSymbol',
            'app_public.resolve_symbol_path',
          ),
        },
      },
      Document: { plans: documentPlans(executor, 'id') },
      PageNode: { plans: treePlans },
      Symbol: { plans: treePlans },
      PublishedTree: { plans: treePlans },
    },
  }
}, 'ResolveDocumentPlugin')
