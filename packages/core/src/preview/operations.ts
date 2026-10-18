import { graphql } from '#gql'

export const PreviewAccessQuery = graphql(`
  query PreviewAccess {
    currentUserId
    currentUserPermissions
  }
`)
