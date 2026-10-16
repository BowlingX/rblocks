import { graphql } from '#gql/gql.js'

export const AuthorizedAppsQuery = graphql(`
  query AuthorizedApps {
    authorizedApps(orderBy: GRANTED_AT_DESC) {
      nodes {
        clientId
        name
        scopes
        grantedAt
        lastUsedAt
      }
    }
  }
`)

export const RevokeAppAccessMutation = graphql(`
  mutation RevokeAppAccess($clientId: String!) {
    revokeAppAccess(input: { pClientId: $clientId }) {
      result
    }
  }
`)
