import type { AssetKind } from '@rblocks/core/cms/assets'

import {
  ASSET_LINK_MARK_NAME,
  ASSET_NODE_NAME,
} from '@rblocks/core/tiptap/schema'

import type { GraphQLClient } from '../graphql/client.js'
import type { RichTextSchemaConstraint } from '../registry/richtext-constraints.js'
import type { JsonNode } from './pm-json.js'

import { AssetPreviewsQuery } from '../graphql/operations.js'
import { walkPmJson } from './pm-json.js'

export interface ResolvedAsset {
  id: string
  kind: AssetKind
  width: number | null
  height: number | null
  thumbhash: string | null
}

function isAssetBearing(node: JsonNode): boolean {
  return node.type === ASSET_NODE_NAME || node.type === ASSET_LINK_MARK_NAME
}

/** Every asset id embedded in a richtext value, node or mark. */
export function embeddedAssetIds(value: unknown): string[] {
  if (typeof value !== 'object' || value === null) return []
  const ids = new Set<string>()
  walkPmJson(value as JsonNode, (node) => {
    if (!isAssetBearing(node)) return
    const id = node.attrs?.['id']
    if (typeof id === 'string' && id) ids.add(id)
  })
  return [...ids]
}

export async function fetchAssets(
  gql: GraphQLClient,
  ids: string[],
): Promise<Map<string, ResolvedAsset>> {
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

function acceptsKind(
  constraint: RichTextSchemaConstraint,
  kind: string,
): boolean {
  const accepted = constraint.assetKinds
  if (!accepted || accepted === 'any') return true
  return accepted.includes(kind)
}

function applyAssetResolution(
  node: JsonNode,
  constraint: RichTextSchemaConstraint,
  assets: Map<string, ResolvedAsset>,
): string | null {
  const attrs = node.attrs
  const id = attrs?.['id']
  if (!attrs || typeof id !== 'string' || !id) {
    return `an ${String(node.type)} carries no asset id`
  }
  const asset = assets.get(id)
  if (!asset) {
    return `asset "${id}" is not in the library, or is not ready to be used yet — find_assets reports the state`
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
): string[] {
  if (typeof value !== 'object' || value === null) return []
  const problems: string[] = []

  walkPmJson(value as JsonNode, (node) => {
    if (!isAssetBearing(node)) return
    const problem = applyAssetResolution(node, constraint, assets)
    if (problem) problems.push(problem)
  })

  return problems
}
