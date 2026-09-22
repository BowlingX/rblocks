import type { ResultOf } from '@graphql-typed-document-node/core'

import type {
  AssetTreeHeadFragment,
  AssetTreeRowFragment,
} from '#graphql/operations.js'

import { stampOf } from '#tools/stamps.js'

import type { AssetResult, TreeResult } from './result-schemas.js'

type AssetTreeRow = ResultOf<typeof AssetTreeRowFragment>

type FolderNode = ResultOf<typeof AssetTreeHeadFragment>

type AssetRow = NonNullable<
  Extract<AssetTreeRow, { __typename: 'AssetNode' }>['asset']
>

/** Only an image or video row carries these, and each carries its own set. */
function intrinsics(asset: AssetRow): Partial<AssetResult> {
  switch (asset.__typename) {
    case 'ImageAsset':
      return {
        width: asset.width,
        height: asset.height,
        thumbhash: asset.thumbhash,
      }
    case 'VideoAsset':
      return {
        width: asset.width,
        height: asset.height,
        durationSeconds: asset.durationSeconds,
      }
    default:
      return {}
  }
}

function treeResult(node: FolderNode): TreeResult {
  return {
    nodeRowId: node.rowId,
    name: node.name,
    slugPath: node.slugPath,
    ...(node.parentId ? { parentId: node.parentId } : {}),
    ...stampOf(node),
  }
}

export function folderResults(
  nodes: readonly (FolderNode | null)[],
): TreeResult[] {
  return nodes.flatMap((node) => (node ? [treeResult(node)] : []))
}

/** The library entry and its asset are separate rows; only the asset goes into a prop, hence `assetId`. */
export function assetResults(
  nodes: readonly (AssetTreeRow | null)[],
): AssetResult[] {
  return nodes.flatMap((node): AssetResult[] => {
    if (!node) return []
    const base = treeResult(node)
    if (node.__typename !== 'AssetNode' || !node.asset) return [base]

    const asset = node.asset
    return [
      {
        ...base,
        assetId: asset.rowId,
        kind: asset.category,
        state: asset.state,
        contentType: asset.contentType,
        originalFilename: asset.originalFilename,
        altText: asset.altText,
        caption: asset.caption,
        watermark: asset.watermark,
        watermarkPosition: asset.watermarkPosition,
        tags: asset.tags,
        customMetadata: asset.customMetadata,
        ...intrinsics(asset),
      },
    ]
  })
}
