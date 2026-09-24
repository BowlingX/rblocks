import type {
  HydratedPublishOpFragment as HydratedOpUnion,
  Scalars,
} from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'

import { executeGraphQL } from '../../execute-graphql.js'
import {
  HydratedPublishFragment,
  HydratePublishQuery as Doc,
} from '../operations.js'

export type PublishId = Scalars['UUID']['output']

export interface HydratedPublish {
  publishId: PublishId
  /**
   * Distinct slug paths the publish touched, in URL form
   */
  affectedSlugs: string[]
  /** Distinct variant `rowId`s the publish touched. */
  affectedVariantIds: string[]
  /**
   * Distinct symbol `document.id`s the publish touched.
   */
  affectedSymbolIds: string[]
}

export interface HydratePublishOptions {
  endpoint: string
  /** Bearer token. Required — hydration reads `publish` which is gated by `is_authenticated()`. */
  accessToken: string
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
      authToken: options.accessToken,
      fetchFn: options.fetchFn,
    },
  )
  if (!publish) return null

  const slugs = new Set<string>()
  const variantIds = new Set<string>()
  const symbolIds = new Set<string>()
  for (const node of publish.publishOperations.nodes) {
    if (!node) continue
    // oxlint-disable-next-line react-hooks/rules-of-hooks
    const op = useFragment(HydratedPublishFragment, node) as HydratedOpUnion
    extractAffected(op, slugs, variantIds, symbolIds)
  }
  return {
    publishId: publish.rowId,
    affectedSlugs: [...slugs],
    affectedVariantIds: [...variantIds],
    affectedSymbolIds: [...symbolIds],
  }
}

const SLUG_BEARING_OPS = new Set([
  'PublishOperationAdd',
  'PublishOperationMove',
  'PublishOperationRenameSlug',
  'PublishOperationUpdateMetadata',
])

const VARIANT_BEARING_OPS = new Set([
  'PublishOperationPublishContent',
  'PublishOperationUnpublish',
])

function extractAffected(
  op: HydratedOpUnion,
  slugs: Set<string>,
  variantIds: Set<string>,
  symbolIds: Set<string>,
) {
  if (SLUG_BEARING_OPS.has(op.__typename)) {
    const source = (
      op as {
        documentSource?: { __typename?: string; slugPath?: string | null }
      }
    ).documentSource
    if (source?.__typename === 'PageNode' && source.slugPath != null) {
      slugs.add(source.slugPath)
    }
    const previous = (op as { previousSlugPath?: string | null })
      .previousSlugPath
    if (previous != null) slugs.add(previous)
    return
  }
  if (op.__typename === 'PublishOperationDelete') {
    addDeletedTargets(op, slugs)
    return
  }
  if (VARIANT_BEARING_OPS.has(op.__typename)) {
    addVariantTargets(
      op as HydratedOpUnion & {
        __typename:
          | 'PublishOperationPublishContent'
          | 'PublishOperationUnpublish'
      },
      slugs,
      variantIds,
      symbolIds,
    )
  }
}

function addDeletedTargets(
  op: HydratedOpUnion & { __typename: 'PublishOperationDelete' },
  slugs: Set<string>,
) {
  const slugPath = op.deletedNode?.slugPath
  if (slugPath != null) slugs.add(slugPath)
}

function addVariantTargets(
  op: HydratedOpUnion & {
    __typename: 'PublishOperationPublishContent' | 'PublishOperationUnpublish'
  },
  slugs: Set<string>,
  variantIds: Set<string>,
  symbolIds: Set<string>,
) {
  if (op.targetId) variantIds.add(op.targetId)
  if (op.tree === 'symbol') {
    if (op.affectedSymbolId) symbolIds.add(op.affectedSymbolId)
    return
  }
  for (const slug of op.affectedSlugPaths ?? []) {
    if (slug != null) slugs.add(slug)
  }
}
