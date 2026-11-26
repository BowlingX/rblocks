import { graphql } from '#gql/gql.js'

export const AssetUploadConfigQuery = graphql(`
  query McpAssetUploadConfig {
    assetUploadConfig {
      acceptedTypes {
        mimeType
        maxBytes
      }
    }
  }
`)

export const CreateAssetUploadMutation = graphql(`
  mutation McpCreateAssetUpload(
    $parentId: UUID
    $slug: String!
    $name: String
    $filename: String!
    $contentType: String!
    $sizeBytes: BigInt!
  ) {
    createAssetUpload(
      input: {
        parentId: $parentId
        slug: $slug
        name: $name
        filename: $filename
        contentType: $contentType
        sizeBytes: $sizeBytes
      }
    ) {
      method
      url
      headers
      expiresAt
      asset {
        rowId
        state
      }
    }
  }
`)

export const CreateAssetReplacementUploadMutation = graphql(`
  mutation McpCreateAssetReplacementUpload(
    $assetId: UUID!
    $filename: String!
    $contentType: String!
    $sizeBytes: BigInt!
  ) {
    createAssetReplacementUpload(
      input: {
        assetId: $assetId
        filename: $filename
        contentType: $contentType
        sizeBytes: $sizeBytes
      }
    ) {
      method
      url
      headers
      expiresAt
      asset {
        rowId
        state
      }
    }
  }
`)

export const FinalizeAssetUploadMutation = graphql(`
  mutation McpFinalizeAssetUpload($assetId: UUID!) {
    finalizeAssetUpload(assetId: $assetId) {
      asset {
        rowId
        state
      }
    }
  }
`)

export const AbortAssetUploadMutation = graphql(`
  mutation McpAbortAssetUpload($assetId: UUID!) {
    abortAssetUpload(assetId: $assetId) {
      asset {
        rowId
        state
      }
    }
  }
`)

export const AssetStateRowFragment = graphql(`
  fragment McpAssetStateRow on Asset {
    rowId
    state
    contentType
    sizeBytes
    errorReason
    replacesAssetId
    assetTrees(first: 1) {
      nodes {
        rowId
      }
    }
    ... on ImageAsset {
      width
      height
      thumbhash
      sha256
    }
    ... on VideoAsset {
      width
      height
    }
  }
`)

/**
 * Polled until the worker moves the row to `ready`, which linking requires.
 * The upload of a replacement is gone once it went through; its id then names
 * the version it became, which leads to the replaced asset.
 */
export const AssetStateQuery = graphql(`
  query McpAssetState($assetId: UUID!) {
    assets(condition: { rowId: $assetId }, first: 1) {
      nodes {
        ...McpAssetStateRow
      }
    }
    assetVersion(rowId: $assetId) {
      asset {
        ...McpAssetStateRow
      }
    }
  }
`)
