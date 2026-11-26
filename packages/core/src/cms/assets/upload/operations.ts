import { graphql } from '#gql'

export const AssetUploadAssetFragment = graphql(`
  fragment AssetUploadAsset on Asset {
    rowId
    state
    contentType
    originalFilename
  }
`)

export const AssetUploadConfigQuery = graphql(`
  query AssetUploadConfig {
    assetUploadConfig {
      acceptedTypes {
        mimeType
        maxBytes
      }
    }
  }
`)

export const AssetUploadPartsQuery = graphql(`
  query AssetUploadParts($assetId: UUID!, $uploadId: String!) {
    assetUploadParts(assetId: $assetId, uploadId: $uploadId) {
      partNumber
      size
      etag
    }
  }
`)

export const CreateAssetUploadMutation = graphql(`
  mutation CreateAssetUpload($input: CreateAssetUploadInput!) {
    createAssetUpload(input: $input) {
      asset {
        rowId
        ...AssetUploadAsset
      }
      method
      url
      headers
      expiresAt
    }
  }
`)

export const CreateAssetMultipartUploadMutation = graphql(`
  mutation CreateAssetMultipartUpload($input: CreateAssetUploadInput!) {
    createAssetMultipartUpload(input: $input) {
      asset {
        rowId
        ...AssetUploadAsset
      }
      uploadId
      key
    }
  }
`)

export const CreateAssetReplacementUploadMutation = graphql(`
  mutation CreateAssetReplacementUpload(
    $input: CreateAssetReplacementUploadInput!
  ) {
    createAssetReplacementUpload(input: $input) {
      asset {
        rowId
        ...AssetUploadAsset
      }
      method
      url
      headers
      expiresAt
    }
  }
`)

export const CreateAssetReplacementMultipartUploadMutation = graphql(`
  mutation CreateAssetReplacementMultipartUpload(
    $input: CreateAssetReplacementUploadInput!
  ) {
    createAssetReplacementMultipartUpload(input: $input) {
      asset {
        rowId
        ...AssetUploadAsset
      }
      uploadId
      key
    }
  }
`)

/** The upload that is on its way to replace the file of an asset, whoever started it. */
export const AssetPendingReplacementQuery = graphql(`
  query AssetPendingReplacement($assetId: UUID!) {
    assets(condition: { rowId: $assetId }, first: 1) {
      nodes {
        rowId
        replacementUpload {
          rowId
          state
        }
      }
    }
  }
`)

/** The upload row of a replacement; gone once its file was applied to the asset. */
export const AssetReplacementUploadQuery = graphql(`
  query AssetReplacementUpload($uploadId: UUID!) {
    assets(condition: { rowId: $uploadId }, first: 1) {
      nodes {
        rowId
        state
        errorReason
      }
    }
  }
`)

export const SignAssetPartMutation = graphql(`
  mutation SignAssetPart(
    $assetId: UUID!
    $uploadId: String!
    $partNumber: Int!
  ) {
    signAssetPart(
      assetId: $assetId
      uploadId: $uploadId
      partNumber: $partNumber
    ) {
      url
    }
  }
`)

export const CompleteAssetMultipartUploadMutation = graphql(`
  mutation CompleteAssetMultipartUpload(
    $assetId: UUID!
    $uploadId: String!
    $parts: [AssetUploadPartInput!]!
  ) {
    completeAssetMultipartUpload(
      assetId: $assetId
      uploadId: $uploadId
      parts: $parts
    ) {
      asset {
        rowId
        ...AssetUploadAsset
      }
    }
  }
`)

export const AbortAssetUploadMutation = graphql(`
  mutation AbortAssetUpload($assetId: UUID!) {
    abortAssetUpload(assetId: $assetId) {
      asset {
        rowId
        ...AssetUploadAsset
      }
    }
  }
`)

export const FinalizeAssetUploadMutation = graphql(`
  mutation FinalizeAssetUpload($assetId: UUID!) {
    finalizeAssetUpload(assetId: $assetId) {
      asset {
        rowId
        ...AssetUploadAsset
      }
    }
  }
`)

export const RetryAssetProcessingMutation = graphql(`
  mutation RetryAssetProcessing($assetId: UUID!) {
    retryAssetProcessing(assetId: $assetId) {
      asset {
        rowId
        ...AssetUploadAsset
      }
    }
  }
`)

export const AssetChangedSubscription = graphql(`
  subscription AssetChanged {
    assetChanged {
      event
      id
      asset {
        rowId
        state
        errorReason
        classificationStatus
        replacesAssetId
      }
    }
  }
`)
