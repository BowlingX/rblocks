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

  input MachineClientInput {
    clientId: String
    name: String
    scopes: [String!]
  }

  """
  The secret is returned exactly once and never stored in clear.
  """
  type MachineClientSecretPayload {
    client: ManagedOauthClient
    clientSecret: String!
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
    Creates a client_credentials client. Requires the \`user_manage\` permission.
    """
    createMachineClient(input: MachineClientInput!): MachineClientSecretPayload
    """
    Replaces a client's secret. Requires the \`user_manage\` permission.
    """
    rotateClientSecret(clientId: String!): MachineClientSecretPayload
  }
`
