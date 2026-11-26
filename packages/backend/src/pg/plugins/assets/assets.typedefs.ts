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

  input CreateAssetReplacementUploadInput {
    """
    The asset whose file is replaced. It keeps its id, name, folder and metadata.
    """
    assetId: UUID!
    filename: String!
    contentType: String!
    sizeBytes: BigInt!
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

  extend interface Asset {
    """
    The upload of a replacement file that is on its way for this asset,
    uploading or being processed; \`abortAssetUpload\` cancels it while it
    is uploading. Null when none is on its way, also once it went through or
    failed.
    """
    replacementUpload: Asset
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
    Registers the upload of a new file for a \`ready\` asset and presigns a
    single PUT upload. The payload's \`asset\` is the upload: an asset row of
    its own whose id \`finalizeAssetUpload\` and \`abortAssetUpload\` take.
    Once it is processed the asset serves the new file, the previous one
    joins \`Asset.versions\` and the upload row disappears; its id then
    names the new version (\`assetVersion\`). The file must be of the
    asset's category; one replacement per asset at a time.
    """
    createAssetReplacementUpload(
      input: CreateAssetReplacementUploadInput!
    ): CreateAssetUploadPayload

    """
    Like \`createAssetReplacementUpload\`, for a multipart upload.
    """
    createAssetReplacementMultipartUpload(
      input: CreateAssetReplacementUploadInput!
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
    enqueueing processing. Idempotent: for a replacement that already went
    through, the payload's \`asset\` is the asset that now serves the file.
    """
    finalizeAssetUpload(assetId: UUID!): FinalizeAssetUploadPayload

    """
    Re-enqueues processing for a \`failed\` asset whose bytes were already
    verified.
    """
    retryAssetProcessing(assetId: UUID!): RetryAssetProcessingPayload
  }
`
