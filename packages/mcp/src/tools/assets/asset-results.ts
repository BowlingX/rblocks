import type { ResultOf } from '@graphql-typed-document-node/core'

import type { McpBrowseAssetsQuery } from '../../gql/graphql.js'
import type { AssetTreeRowFragment } from '../../graphql/operations.js'

type AssetTreeRow = ResultOf<typeof AssetTreeRowFragment>

type FolderNode = NonNullable<
  NonNullable<McpBrowseAssetsQuery['assetFolderSubtree']>['nodes'][number]
>

type AssetRow = NonNullable<
  Extract<AssetTreeRow, { __typename: 'AssetNode' }>['asset']
>

type ImageRow = Extract<AssetRow, { __typename: 'ImageAsset' }>
type VideoRow = Extract<AssetRow, { __typename: 'VideoAsset' }>

export interface TreeResult {
  /** Tree row of the library entry — addresses the entry, never a prop. */
  nodeRowId: string
  name: string
  slugPath: string
  parentId?: string
}

interface AssetResult extends TreeResult {
  /** The id an asset prop or a richtext asset node references. */
  assetId?: string
  kind?: AssetRow['category']
  state?: AssetRow['state']
  contentType?: string
  originalFilename?: string
  altText?: string | null
  tags?: AssetRow['tags']
  customMetadata?: AssetRow['customMetadata']
  width?: ImageRow['width']
  height?: ImageRow['height']
  thumbhash?: ImageRow['thumbhash']
  durationSeconds?: VideoRow['durationSeconds']
}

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
  }
}

export function folderResults(
  nodes: readonly (FolderNode | null)[],
): TreeResult[] {
  return nodes.flatMap((node) => (node ? [treeResult(node)] : []))
}

/**
 * The library entry and the asset it holds are separate rows; only one can be
 * written into a prop, so the result names that one `assetId`.
 */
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
        tags: asset.tags,
        customMetadata: asset.customMetadata,
        ...intrinsics(asset),
      },
    ]
  })
}
