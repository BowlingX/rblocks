import { graphql } from '#gql/gql.js'

export const PublicLoginOptionsQuery = graphql(`
  query PublicLoginOptions {
    loginOptions {
      passwordSignInEnabled
    }
    publicIdentityProviders {
      nodes {
        providerId
        displayName
      }
    }
  }
`)
