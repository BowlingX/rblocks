import { gql } from 'postgraphile/utils'

export const adminTypeDefs = gql`
  input InvitationInput {
    email: String!
    """
    Display name; defaults to the part of the email before the @.
    """
    name: String
    role: UserRole
  }

  type InviteUserPayload {
    user: ManagedUser
  }

  input IdentityProviderConfigInput {
    """
    Stable slug that becomes part of the callback URL; 2 to 63 lowercase letters, digits and dashes. Ignored on update; "credential" is reserved.
    """
    providerId: String!
    displayName: String!
    issuer: String!
    clientId: String!
    """
    Omit or pass null on update to keep the stored secret.
    """
    clientSecret: String
    discoveryEndpoint: String
    scopes: [String!]
    pkce: Boolean
    allowedDomains: [String!]
    roleMapping: JSON
    enabled: Boolean
  }

  type IdentityProviderPayload {
    identityProvider: IdentityProvider
  }

  """
  A \`machine\` client holds \`client_credentials\` and needs no redirect URI;
  an \`app\` client signs users in through the authorization-code flow and
  needs at least one. \`self_registered\` cannot be created here.
  """
  input OauthClientInput {
    kind: OauthClientKind!
    clientId: String
    name: String
    scopes: [String!]
    """
    App clients only. Matched exactly at sign-in, apart from the port of a loopback URI.
    """
    redirectUris: [String!]
    """
    App clients only. \`web\` requires https; \`native\` allows loopback and private-use schemes.
    """
    applicationType: String
    """
    App clients only. A confidential client gets a secret; a public one authenticates with PKCE alone.
    """
    confidential: Boolean
    """
    App clients only. Skips the consent screen; for first-party apps.
    """
    skipConsent: Boolean
    """
    Native app clients only. Lets the app trade its access token for a session in its web views.
    """
    sessionHandoff: Boolean
    """
    Machine clients only. Public JWK Set (or single JWK) for \`private_key_jwt\` assertions; the client then gets no secret.
    """
    jwks: JSON
    """
    Machine clients only. An https URL on a trusted origin serving the JWK Set. Excludes \`jwks\`.
    """
    jwksUri: String
  }

  """
  Fields of an existing client an admin may change. The secret is untouched.
  """
  input OauthClientUpdateInput {
    name: String
    scopes: [String!]
    redirectUris: [String!]
    skipConsent: Boolean
    """
    Provisioned native app clients only. Lets the app trade its access token for a session in its web views.
    """
    sessionHandoff: Boolean
    """
    Replaces the public keys of a \`private_key_jwt\` client; include the old key while clients switch over.
    """
    jwks: JSON
    """
    Replaces the key source of a \`private_key_jwt\` client with a URL serving its JWK Set. Excludes \`jwks\`.
    """
    jwksUri: String
  }

  """
  The secret is returned exactly once and never stored in clear; it is null for a public or \`private_key_jwt\` client.
  """
  type OauthClientSecretPayload {
    client: ManagedOauthClient
    clientSecret: String
  }

  type OauthClientPayload {
    client: ManagedOauthClient
  }

  extend type IdentityProvider {
    """
    Redirect URI to register at the provider.
    """
    callbackUrl: String!
  }

  extend type Mutation {
    """
    Creates a user without a password and emails an invitation. Requires the \`user_manage\` permission.
    """
    inviteUser(input: InvitationInput!): InviteUserPayload
    """
    Replaces the pending invitation link and emails it again. Requires the \`user_manage\` permission.
    """
    resendInvite(userId: String!): InviteUserPayload
    """
    Registers an OpenID Connect provider; endpoints are read from the issuer's discovery document. Requires the \`user_manage\` permission.
    """
    createIdentityProvider(
      input: IdentityProviderConfigInput!
    ): IdentityProviderPayload
    """
    Rewrites a provider's configuration. Requires the \`user_manage\` permission.
    """
    updateIdentityProvider(
      id: String!
      input: IdentityProviderConfigInput!
    ): IdentityProviderPayload
    """
    Creates a machine or app OAuth client. Requires the \`user_manage\` permission.
    """
    createOauthClient(input: OauthClientInput!): OauthClientSecretPayload
    """
    Changes an existing client's name, scopes, redirect URIs or consent handling. Requires the \`user_manage\` permission.
    """
    updateOauthClient(
      clientId: String!
      input: OauthClientUpdateInput!
    ): OauthClientPayload
    """
    Replaces a client's secret. Requires the \`user_manage\` permission.
    """
    rotateClientSecret(clientId: String!): OauthClientSecretPayload
  }
`
