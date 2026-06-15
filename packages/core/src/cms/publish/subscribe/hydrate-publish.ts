import { print } from 'graphql'

import type {
  HydratedPublishOpFragment as HydratedOpUnion,
  HydratePublishQuery,
  HydratePublishQueryVariables,
  Scalars,
} from '#gql/graphql.js'

import { useFragment } from '#gql/fragment-masking.js'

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
): Promise<HydratedPublish | null> {
  const fetchFn = options.fetchFn ?? fetch
  const response = await fetchFn(options.endpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      authorization: `Bearer ${options.accessToken}`,
    },
    body: JSON.stringify({
      query: print(Doc),
      variables: { publishId } satisfies HydratePublishQueryVariables,
    }),
  })
  if (!response.ok) {
    throw new Error(
      `Hydrate publish request failed: ${response.status} ${response.statusText}`,
    )
  }
  const json = (await response.json()) as { data?: HydratePublishQuery }
  const publish = json.data?.publish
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
    if (source?.__typename === 'PageNode' && source.slugPath) {
      slugs.add(source.slugPath)
    }
    const previous = (op as { previousSlugPath?: string | null })
      .previousSlugPath
    if (previous) slugs.add(previous)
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
  if (slugPath) slugs.add(slugPath)
}

function addVariantTargets(
  op: HydratedOpUnion & {
    __typename: 'PublishOperationPublishContent' | 'PublishOperationUnpublish'
  },
  slugs: Set<string>,
  variantIds: Set<string>,
  symbolIds: Set<string>,
) {
  const variant = op.variant
  if (!variant) return
  variantIds.add(variant.rowId)
  const doc = variant.document
  if (!doc) return
  // Discriminate by the op's `tree` tag — set by `queue_variant_*` and the
  // auto trigger via `tree_kind_for_document(document_id)`. More reliable
  // than walking the back-relations on the document, which could change
  // shape (e.g. a future symbol library promotion that adds a document_tree
  // row to a symbol document).
  if (op.tree === 'symbol') {
    symbolIds.add(doc.rowId)
    return
  }
  for (const tree of doc.documentTrees?.nodes ?? []) {
    if (tree?.slugPath) slugs.add(tree.slugPath)
  }
}
