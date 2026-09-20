import type { AssetKind } from '@rblocks/core/cms/assets'

import { ASSET_NODE_NAME, LINK_MARK_NAME } from '@rblocks/core/tiptap/schema'
import { isUuid } from '@rblocks/core/utils/uuid'

import type { GraphQLClient } from '#graphql/client.js'
import type { RichTextSchemaConstraint } from '#registry/richtext-constraints.js'

import { AssetPreviewsQuery } from '#graphql/operations.js'

import type { JsonNode } from './pm-json.js'

import { walkRichText } from './pm-json.js'
import { idOf } from './reference-targets.js'

export interface ResolvedAsset {
  id: string
  kind: AssetKind
  width: number | null
  height: number | null
  thumbhash: string | null
}

/** An asset node's own attrs, or the id a link mark names in whichever form the caller wrote it. */
function assetAttrsOf(node: JsonNode): Record<string, unknown> | null {
  if (node.type === ASSET_NODE_NAME) return node.attrs ?? {}
  if (node.type !== LINK_MARK_NAME || node.attrs?.['kind'] !== 'asset') {
    return null
  }
  const id = idOf(node.attrs['asset'])
  return id ? { id } : {}
}

export function embeddedAssetIds(value: unknown) {
  const ids = new Set<string>()
  walkRichText(value, (node) => {
    const id = assetAttrsOf(node)?.['id']
    if (typeof id === 'string' && id) ids.add(id)
  })
  return [...ids]
}

export async function fetchAssets(gql: GraphQLClient, ids: string[]) {
  const wanted = ids.filter((id) => isUuid(id))
  if (wanted.length === 0) return new Map()
  const data = await gql(AssetPreviewsQuery, { ids: wanted })
  const byId = new Map<string, ResolvedAsset>()
  for (const asset of data.assetPreviews) {
    // Unknown and soft-deleted ids are absent from the result, so a missing entry means "no such asset".
    if (asset.state !== 'ready') continue
    const sized =
      asset.__typename === 'ImageAsset' || asset.__typename === 'VideoAsset'
        ? asset
        : null
    byId.set(asset.rowId, {
      id: asset.rowId,
      kind: asset.category,
      width: sized?.width ?? null,
      height: sized?.height ?? null,
      thumbhash:
        asset.__typename === 'ImageAsset' ? (asset.thumbhash ?? null) : null,
    })
  }
  return byId
}

function acceptsKind(constraint: RichTextSchemaConstraint, kind: string) {
  const accepted = constraint.assetKinds
  if (!accepted || accepted === 'any') return true
  return accepted.includes(kind)
}

function applyAssetResolution(
  node: JsonNode,
  attrs: Record<string, unknown>,
  constraint: RichTextSchemaConstraint,
  assets: Map<string, ResolvedAsset>,
) {
  // Nothing to resolve into a field that forbids assets; richTextProblems owns that refusal.
  if (!constraint.assetKinds) return null
  const id = attrs['id']
  if (typeof id !== 'string' || !id) {
    return `a ${String(node.type)} carries no asset id`
  }
  const asset = assets.get(id)
  if (!asset) {
    return `asset "${id}" is not in the library, or is not ready yet. find_assets reports the state`
  }
  if (!acceptsKind(constraint, asset.kind)) {
    const accepted = constraint.assetKinds
    return `asset "${id}" is a ${asset.kind}, which this field does not accept (${Array.isArray(accepted) ? accepted.join(', ') : 'none'})`
  }

  if (node.type === ASSET_NODE_NAME) {
    attrs['kind'] = asset.kind
    attrs['width'] = asset.width
    attrs['height'] = asset.height
    attrs['thumbhash'] = asset.thumbhash
  } else {
    node.attrs!['asset'] = { $asset: true, id, kind: asset.kind }
  }
  return null
}

/**
 * Snapshot attributes are rewritten from the resolved row, not validated: nothing downstream
 * re-reads them, so a caller-supplied width or thumbhash would be unverified and authoritative.
 */
export function applyAssetResolutions(
  value: unknown,
  constraint: RichTextSchemaConstraint,
  assets: Map<string, ResolvedAsset>,
) {
  const problems: string[] = []

  walkRichText(value, (node) => {
    const attrs = assetAttrsOf(node)
    if (!attrs) return
    const problem = applyAssetResolution(node, attrs, constraint, assets)
    if (problem) problems.push(problem)
  })

  return problems
}
