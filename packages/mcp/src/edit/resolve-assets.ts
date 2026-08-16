import type { AssetKind } from '@rblocks/core/cms/assets'

import { ASSET_NODE_NAME, LINK_MARK_NAME } from '@rblocks/core/tiptap/schema'

import type { GraphQLClient } from '../graphql/client.js'
import type { RichTextSchemaConstraint } from '../registry/richtext-constraints.js'
import type { JsonNode } from './pm-json.js'

import { AssetPreviewsQuery } from '../graphql/operations.js'
import { walkRichText } from './pm-json.js'
import { NO_ASSETS } from './richtext-check.js'

export interface ResolvedAsset {
  id: string
  kind: AssetKind
  width: number | null
  height: number | null
  thumbhash: string | null
}

/** An asset node's own attrs, or the `$asset` marker nested in a link mark. */
function assetAttrsOf(node: JsonNode): Record<string, unknown> | null {
  if (node.type === ASSET_NODE_NAME) return node.attrs ?? {}
  if (node.type !== LINK_MARK_NAME || node.attrs?.['kind'] !== 'asset') {
    return null
  }
  const marker = node.attrs['asset']
  return typeof marker === 'object' && marker !== null
    ? (marker as Record<string, unknown>)
    : {}
}

/** Every asset id embedded in a richtext value, node or mark. */
export function embeddedAssetIds(value: unknown) {
  const ids = new Set<string>()
  walkRichText(value, (node) => {
    const id = assetAttrsOf(node)?.['id']
    if (typeof id === 'string' && id) ids.add(id)
  })
  return [...ids]
}

export async function fetchAssets(gql: GraphQLClient, ids: string[]) {
  if (ids.length === 0) return new Map()
  const data = await gql(AssetPreviewsQuery, { ids })
  const byId = new Map<string, ResolvedAsset>()
  for (const preview of data.assetPreviews) {
    // Unknown and soft-deleted ids are simply absent from the result — a missing entry means "no such asset".
    if (preview.state !== 'ready') continue
    byId.set(preview.id, {
      id: preview.id,
      kind: preview.kind,
      width: preview.width ?? null,
      height: preview.height ?? null,
      thumbhash: preview.thumbhash ?? null,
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
  // Before the lookup, so a field with no assets says so, not "unknown id".
  if (!constraint.assetKinds) return NO_ASSETS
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

  attrs['kind'] = asset.kind
  if (node.type === ASSET_NODE_NAME) {
    attrs['width'] = asset.width
    attrs['height'] = asset.height
    attrs['thumbhash'] = asset.thumbhash
  } else {
    // Without `$asset` the renderer reads the nested value as null and emits an empty href.
    attrs['$asset'] = true
  }
  return null
}

/**
 * Checks every embedded asset against the library and the field's own accept
 * list, and rewrites its snapshot attributes from the resolved row. The
 * snapshot lets a page reserve space before the image loads and nothing
 * downstream re-reads it, so a caller-supplied width or thumbhash would be
 * unverified and authoritative — replaced rather than validated.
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
