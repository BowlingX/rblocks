import type { PublishStatus, Scalars } from '#gql/graphql.js'

import {
  type ExecuteGraphQLOptions,
  executeGraphQL,
} from '#cms/execute-graphql.js'

import {
  HydratePublishQuery as Doc,
  PublishesFinishedSinceQuery,
} from '../operations.js'

export type PublishId = Scalars['UUID']['output']

export interface HydratedPublish {
  publishId: PublishId
  /** Distinct page slug paths whose content or URL changed, including the old path of moved, renamed or deleted pages. */
  affectedSlugs: string[]
  /** Old and new slug paths of pages that changed URL or got deleted; every lookup below them changed too. */
  affectedSubtreeSlugs: string[]
  /** Distinct variant `rowId`s the publish touched. */
  affectedVariantIds: string[]
  /** Distinct symbol `document.id`s the publish touched. */
  affectedSymbolIds: string[]
  /** Live slug paths of the touched symbols, old and new, including every symbol below a moved or renamed folder. */
  affectedSymbolSlugs: string[]
  /** Names of the collections whose items were published, unpublished or deleted. */
  affectedCollections: string[]
  /** Changed collection items, for collections with at most 1,000 of them. */
  affectedCollectionItemIds: string[]
  /** Collections with more than 1,000 changed items; any of their items may have changed. */
  affectedBulkCollections: string[]
  /** Whether the page tree or page content changed. */
  documentsChanged: boolean
}

/** A failed publish keeps the ops that did apply, so it needs hydration as much as an applied one. */
export function isFinishedPublish(status: PublishStatus) {
  return status === 'applied' || status === 'failed'
}

export interface HydratePublishOptions {
  endpoint: string
  /** Service tokens; hydration reads `publish`, which is gated by `is_authenticated()`. */
  tokens: NonNullable<ExecuteGraphQLOptions['tokens']>
  fetchFn?: typeof fetch
}

export async function hydratePublish(
  publishId: PublishId,
  options: HydratePublishOptions,
) {
  const { publish } = await executeGraphQL(
    Doc,
    { publishId },
    {
      endpoint: options.endpoint,
      tokens: options.tokens,
      fetchFn: options.fetchFn,
    },
  )
  if (!publish) return null
  const targets = publish.affectedTargets
  return {
    publishId: publish.rowId,
    affectedSlugs: present(targets?.slugPaths),
    affectedSubtreeSlugs: present(targets?.subtreeSlugPaths),
    affectedVariantIds: present(targets?.variantIds),
    affectedSymbolIds: present(targets?.symbolIds),
    affectedSymbolSlugs: present(targets?.symbolSlugPaths),
    affectedCollections: present(targets?.collectionNames),
    affectedCollectionItemIds: present(targets?.collectionItemIds),
    affectedBulkCollections: present(targets?.bulkCollectionNames),
    documentsChanged: targets?.documentsChanged ?? false,
  }
}

function present(values: readonly (string | null)[] | null | undefined) {
  return (values ?? []).filter((value) => value != null)
}

/** Publishes that finished after `since`, for a subscriber that missed their events while disconnected. */
export async function publishesFinishedSince(
  since: Date,
  options: HydratePublishOptions,
) {
  const { publishesFinishedSinceList } = await executeGraphQL(
    PublishesFinishedSinceQuery,
    { since: since.toISOString() },
    options,
  )
  return (publishesFinishedSinceList ?? []).flatMap((publish) =>
    publish ? [publish.rowId] : [],
  )
}
