import { graphql } from '../../gql/gql.js'

export const AssetUploadConfigQuery = graphql(`
  query McpAssetUploadConfig {
    assetUploadConfig {
      acceptedMimeTypes
      maxBytesImage
      maxBytesVideo
      maxBytesOther
      maxBytesSvg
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
    $orderIndex: String
  ) {
    createAssetUpload(
      input: {
        parentId: $parentId
        slug: $slug
        name: $name
        filename: $filename
        contentType: $contentType
        sizeBytes: $sizeBytes
        orderIndex: $orderIndex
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

/** Polled until the worker moves the row to `ready`, which linking requires. */
export const AssetStateQuery = graphql(`
  query McpAssetState($assetId: UUID!) {
    assets(condition: { rowId: $assetId }, first: 1) {
      nodes {
        rowId
        state
        contentType
        sizeBytes
        errorReason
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
    }
  }
`)
