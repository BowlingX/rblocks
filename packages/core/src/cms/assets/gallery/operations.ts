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
  ) {
    updateAssetMetadata(
      input: {
        pAssetId: $assetId
        pAltText: $altText
        pTags: $tags
        pCustomMetadata: $customMetadata
        pCaption: $caption
        pWatermark: $watermark
        pWatermarkPosition: $watermarkPosition
      }
    ) {
      result {
        ...AssetGalleryAsset
      }
    }
  }
`)
