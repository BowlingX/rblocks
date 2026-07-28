import type { McpSearchAssetsQuery } from '../gql/graphql.js'

type AssetTreeNode = NonNullable<
  NonNullable<McpSearchAssetsQuery['assetSearchNodes']>['nodes'][number]
>

type AssetRow = NonNullable<
  Extract<AssetTreeNode, { __typename: 'AssetNode' }>['asset']
>

type ImageRow = Extract<AssetRow, { __typename: 'ImageAsset' }>
type VideoRow = Extract<AssetRow, { __typename: 'VideoAsset' }>

interface AssetResult {
  /** Tree row of the library entry — addresses the entry, never a prop. */
  nodeRowId: string
  name: string
  slug: string
  folder?: true
  /** The id an asset prop or a richtext asset node references. */
  assetId?: string
  kind?: AssetRow['category']
  state?: AssetRow['state']
  contentType?: string
  originalFilename?: string
  altText?: string | null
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

/**
 * The library entry and the asset it holds are separate rows; only one can be
 * written into a prop, so the result names that one `assetId`.
 */
export function assetResults(
  nodes: readonly (AssetTreeNode | null)[],
): AssetResult[] {
  return nodes.flatMap((node): AssetResult[] => {
    if (!node) return []
    const base: AssetResult = {
      nodeRowId: node.rowId,
      name: node.name,
      slug: node.slug,
    }
    if (node.__typename !== 'AssetNode') return [{ ...base, folder: true }]
    if (!node.asset) return [base]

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
        ...intrinsics(asset),
      },
    ]
  })
}
