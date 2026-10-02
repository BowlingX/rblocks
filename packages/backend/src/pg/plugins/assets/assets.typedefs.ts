import { gql } from 'postgraphile/utils'

export const assetsTypeDefs = gql`
  input CreateAssetUploadInput {
    """
    Parent folder; null places the asset at the tree root.
    """
    parentId: UUID
    slug: String!
    name: String
    filename: String!
    contentType: String!
    sizeBytes: BigInt!
    orderIndex: String
  }

  input AssetUploadPartInput {
    partNumber: Int!
    etag: String!
  }

  type AcceptedAssetType {
    mimeType: String!
    """
    Largest accepted upload of this type, in bytes.
    """
    maxBytes: BigInt!
  }

  type AssetUploadConfig {
    acceptedTypes: [AcceptedAssetType!]!
  }

  type AssetUploadPart {
    partNumber: Int!
    size: BigInt!
    etag: String!
  }

  type CreateAssetUploadPayload {
    asset: Asset
    method: String!
    url: String!
    headers: JSON!
    expiresAt: Datetime!
  }

  type CreateAssetMultipartUploadPayload {
    asset: Asset
    uploadId: String!
    """
    The upload key to echo in part and completion calls (the asset id).
    """
    key: String!
  }

  type SignAssetPartPayload {
    url: String!
    expiresAt: Datetime!
  }

  type CompleteAssetMultipartUploadPayload {
    asset: Asset
  }

  type AbortAssetUploadPayload {
    asset: Asset
  }

  type FinalizeAssetUploadPayload {
    asset: Asset
  }

  type RetryAssetProcessingPayload {
    asset: Asset
  }

  extend type Query {
    """
    Accepted upload types with their size limits.
    """
    assetUploadConfig: AssetUploadConfig!

    """
    Parts uploaded so far for a resumable multipart upload.
    """
    assetUploadParts(assetId: UUID!, uploadId: String!): [AssetUploadPart!]!
  }

  extend type Mutation {
    """
    Registers a pending asset and presigns a single PUT upload. Confirm
    with \`finalizeAssetUpload\`.
    """
    createAssetUpload(input: CreateAssetUploadInput!): CreateAssetUploadPayload

    """
    Registers a pending asset for a multipart upload. Sign parts with
    \`signAssetPart\`, then \`completeAssetMultipartUpload\` and
    \`finalizeAssetUpload\`.
    """
    createAssetMultipartUpload(
      input: CreateAssetUploadInput!
    ): CreateAssetMultipartUploadPayload

    """
    Presigns the upload of a single multipart part.
    """
    signAssetPart(
      assetId: UUID!
      uploadId: String!
      partNumber: Int!
    ): SignAssetPartPayload

    """
    Completes the multipart upload in storage; verification happens in
    \`finalizeAssetUpload\`.
    """
    completeAssetMultipartUpload(
      assetId: UUID!
      uploadId: String!
      parts: [AssetUploadPartInput!]!
    ): CompleteAssetMultipartUploadPayload

    """
    Cancels an in-flight upload and schedules cleanup of already
    transferred bytes.
    """
    abortAssetUpload(assetId: UUID!): AbortAssetUploadPayload

    """
    Verifies the uploaded bytes and moves the asset to \`uploaded\`,
    enqueueing processing. Idempotent.
    """
    finalizeAssetUpload(assetId: UUID!): FinalizeAssetUploadPayload

    """
    Re-enqueues processing for a \`failed\` asset whose bytes were already
    verified.
    """
    retryAssetProcessing(assetId: UUID!): RetryAssetProcessingPayload
  }
`
