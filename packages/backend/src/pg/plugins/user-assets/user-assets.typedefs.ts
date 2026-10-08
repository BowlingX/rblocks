import { gql } from 'postgraphile/utils'

export const userAssetsTypeDefs = gql`
  type AvatarUploadConfig {
    """
    Whether this server stores profile pictures; it needs object storage and the image proxy.
    """
    enabled: Boolean!
    """
    Largest accepted upload, in bytes.
    """
    maxBytes: BigInt!
    acceptedTypes: [String!]!
  }

  input CreateAvatarUploadInput {
    contentType: String!
    sizeBytes: BigInt!
  }

  type CreateAvatarUploadPayload {
    userAssetId: UUID!
    method: String!
    url: String!
    headers: JSON!
  }

  type FinalizeAvatarUploadPayload {
    """
    The new profile picture URL.
    """
    image: String!
  }

  extend type Query {
    """
    Whether profile pictures can be uploaded, and their limits.
    """
    avatarUploadConfig: AvatarUploadConfig!
  }

  extend type Mutation {
    """
    Registers a pending profile picture and presigns its single PUT upload.
    Confirm with \`finalizeAvatarUpload\`.
    """
    createAvatarUpload(
      input: CreateAvatarUploadInput!
    ): CreateAvatarUploadPayload

    """
    Verifies the uploaded bytes and makes them the signed-in user's profile
    picture, replacing the previous one.
    """
    finalizeAvatarUpload(userAssetId: UUID!): FinalizeAvatarUploadPayload
  }
`
