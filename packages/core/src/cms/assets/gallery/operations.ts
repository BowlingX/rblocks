import { graphql } from '#gql'

export const AssetGalleryAssetFragment = graphql(`
  fragment AssetGalleryAsset on Asset {
    rowId
    state
    classificationStatus
    category
    contentType
    originalFilename
    sizeBytes
    altText
    tags
    caption
    watermark
    watermarkPosition
    customMetadata
    revision
    exif {
      camera
      lens
      aperture
      exposure
      iso
      focalLength
      capturedAt
    }
    createdAt
    updatedAt
    thumbnailUrl
    previewUrl
    downloadUrl
    ... on ImageAsset {
      width
      height
      thumbhash
    }
    ... on VideoAsset {
      width
      height
      durationSeconds
    }
  }
`)

export const AssetGalleryItemFragment = graphql(`
  fragment AssetGalleryItem on AssetNode {
    rowId
    parentId
    slug
    name
    orderIndex
    asset {
      ...AssetGalleryAsset
    }
  }
`)

/** Rereads one asset into the cache, e.g. after a save lost to a concurrent change. */
export const ReloadAssetGalleryAssetQuery = graphql(`
  query ReloadAssetGalleryAsset($id: UUID!) {
    assets(condition: { rowId: $id }, first: 1) {
      nodes {
        ...AssetGalleryAsset
      }
    }
  }
`)

export const AssetFolderNodesQuery = graphql(`
  query AssetFolderNodes(
    $folderId: UUID
    $sort: AssetGallerySort
    $desc: Boolean
    $category: [AssetCategory]
    $first: Int
    $after: Cursor
  ) {
    assetFolderNodes(
      pParentId: $folderId
      pSort: $sort
      pDesc: $desc
      pCategory: $category
      first: $first
      after: $after
    ) {
      nodes {
        ... on AssetNode {
          ...AssetGalleryItem
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)

export const AssetSearchNodesQuery = graphql(`
  query AssetSearchNodes(
    $search: String
    $sort: AssetGallerySort
    $desc: Boolean
    $category: [AssetCategory]
    $first: Int
    $after: Cursor
  ) {
    assetSearchNodes(
      pSearch: $search
      pSort: $sort
      pDesc: $desc
      pCategory: $category
      first: $first
      after: $after
    ) {
      nodes {
        ... on AssetNode {
          ...AssetGalleryItem
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)

export const UpdateAssetMetadataMutation = graphql(`
  mutation UpdateAssetMetadata(
    $assetId: UUID!
    $altText: String
    $tags: [String]
    $customMetadata: JSON
    $caption: String
    $watermark: Boolean
    $watermarkPosition: AssetAnchor
    $revision: Int
  ) {
    updateAssetMetadata(
      input: {
        pAssetId: $assetId
        pRevision: $revision
        pAltText: $altText
        pTags: $tags
        pCustomMetadata: $customMetadata
        pCaption: $caption
        pWatermark: $watermark
        pWatermarkPosition: $watermarkPosition
      }
    ) {
      result {
        revision
        ...AssetGalleryAsset
      }
    }
  }
`)
