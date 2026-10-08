import { graphql } from '#gql/gql.js'

export const AvatarUploadConfigQuery = graphql(`
  query AvatarUploadConfig {
    avatarUploadConfig {
      enabled
      maxBytes
      acceptedTypes
    }
  }
`)

export const CreateAvatarUploadMutation = graphql(`
  mutation CreateAvatarUpload($input: CreateAvatarUploadInput!) {
    createAvatarUpload(input: $input) {
      userAssetId
      method
      url
      headers
    }
  }
`)

export const FinalizeAvatarUploadMutation = graphql(`
  mutation FinalizeAvatarUpload($userAssetId: UUID!) {
    finalizeAvatarUpload(userAssetId: $userAssetId) {
      image
    }
  }
`)

export const RemoveAvatarMutation = graphql(`
  mutation RemoveAvatar {
    removeAvatar(input: {}) {
      result
    }
  }
`)
