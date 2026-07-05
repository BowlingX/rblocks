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

export const AssetGalleryNodesQuery = graphql(`
  query AssetGalleryNodes(
    $folderId: UUID
    $search: String
    $sort: AssetGallerySort
    $desc: Boolean
    $first: Int
    $after: Cursor
  ) {
    assetGalleryNodes(
      pParentId: $folderId
      pSearch: $search
      pSort: $sort
      pDesc: $desc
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
  ) {
    updateAssetMetadata(
      input: {
        pAssetId: $assetId
        pAltText: $altText
        pTags: $tags
        pCustomMetadata: $customMetadata
      }
    ) {
      result {
        ...AssetGalleryAsset
      }
    }
  }
`)
