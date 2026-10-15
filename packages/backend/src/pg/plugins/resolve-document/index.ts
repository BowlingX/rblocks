import type {
  PgClient,
  PgCodecWithAttributes,
  PgExecutor,
  PgResource,
} from 'postgraphile/@dataplan/pg'

import { loadOneWithPgClient } from 'postgraphile/@dataplan/pg'
import { context, lambda, type Step } from 'postgraphile/grafast'
import { extendSchema } from 'postgraphile/utils'

import type {
  PageNodeResolvedDocumentArgs,
  QueryResolvePageArgs,
} from '#gql-types.js'
import type { TypedFieldArgs } from '#pg/types.js'

import { settingsHavePermission } from '#pg/claims.js'

import { resolveDocumentTypeDefs } from './resolve-document.typedefs.js'
import { resolveDocumentJson, resolvePathId } from './sql.js'
import { requiredPermission, strategyFromArgs } from './strategy.js'

type RecordAttr = 'document_id' | 'id'

interface RecordStep {
  get(key: RecordAttr): Step<string | null>
}

type ResolveEntry = readonly [
  documentId: string | null,
  variantContext: PageNodeResolvedDocumentArgs['context'],
  published: PageNodeResolvedDocumentArgs['published'],
  publishedSymbols: PageNodeResolvedDocumentArgs['publishedSymbols'],
  settings: Record<string, string | undefined> | null,
]

function resolveEntry(
  client: PgClient,
  [
    documentId,
    variantContext,
    published,
    publishedSymbols,
    settings,
  ]: ResolveEntry,
) {
  if (!documentId) return Promise.resolve(null)
  const strategy = strategyFromArgs(variantContext, published, publishedSymbols)
  if (!settingsHavePermission(settings, requiredPermission(strategy))) {
    return Promise.resolve(null)
  }
  return resolveDocumentJson(client, documentId, strategy)
}

const loadResolved = (client: PgClient, batch: readonly ResolveEntry[]) =>
  Promise.all(batch.map((entry) => resolveEntry(client, entry)))

function documentPlans(executor: PgExecutor, attr: RecordAttr) {
  const resolved = (
    $record: RecordStep,
    fieldArgs: TypedFieldArgs<PageNodeResolvedDocumentArgs>,
  ) =>
    loadOneWithPgClient(
      executor,
      [
        $record.get(attr),
        fieldArgs.getRaw('context'),
        fieldArgs.getRaw('published'),
        fieldArgs.getRaw('publishedSymbols'),
        context().get('pgSettings'),
      ],
      loadResolved,
    )
  return {
    resolvedDocument: (
      $record: RecordStep,
      fieldArgs: TypedFieldArgs<PageNodeResolvedDocumentArgs>,
    ) =>
      lambda(resolved($record, fieldArgs), (document) =>
        document ? { root: document.root } : null,
      ),
    inlinedSymbolIds: (
      $record: RecordStep,
      fieldArgs: TypedFieldArgs<PageNodeResolvedDocumentArgs>,
    ) =>
      lambda(
        resolved($record, fieldArgs),
        (document) => document?.inlinedSymbolIds ?? [],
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
  const publishedSymbolTree = resources['published_symbol_tree']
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
            publishedSymbolTree,
            'resolvePublishedSymbol',
            'app_public.resolve_published_symbol_path',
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
      PublishedSymbolTree: { plans: treePlans },
    },
  }
}, 'ResolveDocumentPlugin')
