import { graphql } from '#gql/gql.js'

export const ManagedUserRowFragment = graphql(`
  fragment ManagedUserRow on ManagedUser {
    id
    rowId
    name
    email
    image
    role
    status
    banned
    banReason
    createdAt
    lastSeenAt
    hasPassword
    linkedProviderIds
  }
`)

export const AdminUsersQuery = graphql(`
  query AdminUsers(
    $query: String
    $role: UserRole
    $status: ManagedUserStatus
    $sort: ManagedUserSort
    $desc: Boolean
    $first: Int
    $after: Cursor
  ) {
    searchManagedUsers(
      pQuery: $query
      pRole: $role
      pStatus: $status
      pSort: $sort
      pDesc: $desc
      first: $first
      after: $after
    ) {
      nodes {
        ...ManagedUserRow
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)

export const InviteUserMutation = graphql(`
  mutation InviteUser($input: InvitationInput!) {
    inviteUser(input: $input) {
      user {
        ...ManagedUserRow
      }
    }
  }
`)

export const ResendInviteMutation = graphql(`
  mutation ResendInvite($userId: String!) {
    resendInvite(userId: $userId) {
      user {
        ...ManagedUserRow
      }
    }
  }
`)

export const RevokeInviteMutation = graphql(`
  mutation RevokeInvite($userId: String!) {
    revokeInvite(input: { pUserId: $userId }) {
      result
    }
  }
`)

export const SetUserRoleMutation = graphql(`
  mutation SetUserRole($userId: String!, $role: UserRole!) {
    setUserRole(input: { pUserId: $userId, pRole: $role }) {
      result {
        ...ManagedUserRow
      }
    }
  }
`)

export const BanUserMutation = graphql(`
  mutation BanUser($userId: String!, $reason: String, $expiresAt: Datetime) {
    banUser(
      input: { pUserId: $userId, pReason: $reason, pExpiresAt: $expiresAt }
    ) {
      result {
        ...ManagedUserRow
      }
    }
  }
`)

export const UnbanUserMutation = graphql(`
  mutation UnbanUser($userId: String!) {
    unbanUser(input: { pUserId: $userId }) {
      result {
        ...ManagedUserRow
      }
    }
  }
`)

export const RevokeUserSessionsMutation = graphql(`
  mutation RevokeUserSessions($userId: String!) {
    revokeUserSessions(input: { pUserId: $userId }) {
      result
    }
  }
`)

export const DeleteUserMutation = graphql(`
  mutation DeleteUser($userId: String!) {
    deleteUser(input: { pUserId: $userId }) {
      result
    }
  }
`)

export const IdentityProviderRowFragment = graphql(`
  fragment IdentityProviderRow on IdentityProvider {
    id
    rowId
    providerId
    displayName
    issuer
    enabled
    allowedDomains
    roleMapping
    clientId
    hasClientSecret
    scopes
    pkce
    callbackUrl
  }
`)

export const AdminIdentityProvidersQuery = graphql(`
  query AdminIdentityProviders {
    identityProviders(orderBy: [DISPLAY_NAME_ASC]) {
      nodes {
        ...IdentityProviderRow
      }
    }
  }
`)

export const CreateIdentityProviderMutation = graphql(`
  mutation CreateIdentityProvider($input: IdentityProviderConfigInput!) {
    createIdentityProvider(input: $input) {
      identityProvider {
        ...IdentityProviderRow
      }
    }
  }
`)

export const UpdateIdentityProviderMutation = graphql(`
  mutation UpdateIdentityProvider(
    $id: String!
    $input: IdentityProviderConfigInput!
  ) {
    updateIdentityProvider(id: $id, input: $input) {
      identityProvider {
        ...IdentityProviderRow
      }
    }
  }
`)

export const SetIdentityProviderEnabledMutation = graphql(`
  mutation SetIdentityProviderEnabled($id: String!, $enabled: Boolean!) {
    setIdentityProviderEnabled(input: { pId: $id, pEnabled: $enabled }) {
      result {
        ...IdentityProviderRow
      }
    }
  }
`)

export const DeleteIdentityProviderMutation = graphql(`
  mutation DeleteIdentityProvider($id: String!) {
    deleteIdentityProvider(input: { pId: $id }) {
      result
    }
  }
`)

export const OauthClientRowFragment = graphql(`
  fragment OauthClientRow on ManagedOauthClient {
    id
    clientId
    name
    kind
    disabled
    scopes
    hasSecret
    redirectUris
    applicationType
    skipConsent
    sessionHandoff
    tokenEndpointAuthMethod
    jwks
    jwksUri
    createdAt
    owner {
      rowId
      name
      image
      kind
    }
  }
`)

export const AdminOauthClientsQuery = graphql(`
  query AdminOauthClients {
    managedOauthClients(orderBy: [CREATED_AT_DESC]) {
      nodes {
        ...OauthClientRow
      }
    }
  }
`)

export const CreateOauthClientMutation = graphql(`
  mutation CreateOauthClient($input: OauthClientInput!) {
    createOauthClient(input: $input) {
      clientSecret
      client {
        clientId
        name
        ...OauthClientRow
      }
    }
  }
`)

export const UpdateOauthClientMutation = graphql(`
  mutation UpdateOauthClient(
    $clientId: String!
    $input: OauthClientUpdateInput!
  ) {
    updateOauthClient(clientId: $clientId, input: $input) {
      client {
        ...OauthClientRow
      }
    }
  }
`)

export const RotateClientSecretMutation = graphql(`
  mutation RotateClientSecret($clientId: String!) {
    rotateClientSecret(clientId: $clientId) {
      clientSecret
      client {
        ...OauthClientRow
      }
    }
  }
`)

export const SetOauthClientDisabledMutation = graphql(`
  mutation SetOauthClientDisabled($clientId: String!, $disabled: Boolean!) {
    setOauthClientDisabled(
      input: { pClientId: $clientId, pDisabled: $disabled }
    ) {
      result {
        ...OauthClientRow
      }
    }
  }
`)

export const DeleteOauthClientMutation = graphql(`
  mutation DeleteOauthClient($clientId: String!) {
    deleteOauthClient(input: { pClientId: $clientId }) {
      result
    }
  }
`)

export const AuthSettingsRowFragment = graphql(`
  fragment AuthSettingsRow on AuthSetting {
    passwordSignInEnabled
    passwordSignInBlockers
    secondFactorRequired
    canRequireSecondFactor
    passkeySignInEnabled
  }
`)

export const AdminAuthSettingsQuery = graphql(`
  query AdminAuthSettings {
    currentAuthSettings {
      ...AuthSettingsRow
    }
  }
`)

export const UpdateAuthSettingsMutation = graphql(`
  mutation UpdateAuthSettings(
    $passwordSignIn: Boolean
    $secondFactor: Boolean
    $passkeySignIn: Boolean
  ) {
    updateAuthSettings(
      input: {
        pPasswordSignInEnabled: $passwordSignIn
        pSecondFactorRequired: $secondFactor
        pPasskeySignInEnabled: $passkeySignIn
      }
    ) {
      result {
        ...AuthSettingsRow
      }
    }
  }
`)

export const AuditEventRowFragment = graphql(`
  fragment AuditEventRow on AuditEvent {
    __typename
    id
    rowId
    occurredAt
    targetKind
    action
    auditAction
    targetId
    name
    auditId
    summary
    actor {
      rowId
      name
      image
      kind
    }
    viaClientId
    viaClient {
      name
    }
    ... on AuditPageEvent {
      documentId
      nodeId
      slugPath
      nodeType
      publishId
      variantId
    }
    ... on AuditSymbolEvent {
      documentId
      nodeId
      slugPath
      nodeType
      publishId
      variantId
    }
    ... on AuditCollectionItemEvent {
      publishId
    }
    ... on AuditVariantEvent {
      documentId
      variantId
    }
    ... on AuditTemplateEvent {
      documentId
      nodeId
      slugPath
      nodeType
    }
    ... on AuditAssetEvent {
      assetId
      nodeId
      slugPath
      nodeType
    }
    ... on AuditPublishEvent {
      publishId
    }
    ... on AuditUserEvent {
      targetUserId
    }
    ... on AuditOauthClientEvent {
      targetClientId
      targetUserId
    }
    ... on AuditIdentityProviderEvent {
      targetProviderId
    }
  }
`)

export const AdminAuditEventsQuery = graphql(`
  query AdminAuditEvents(
    $actorUserId: String
    $targetKind: AuditTargetKind
    $action: AuditEventAction
    $from: Datetime
    $to: Datetime
    $sort: AuditEventSort
    $desc: Boolean
    $first: Int
    $after: Cursor
  ) {
    auditEvents(
      pActorUserId: $actorUserId
      pTargetKind: $targetKind
      pAction: $action
      pFrom: $from
      pTo: $to
      pSort: $sort
      pDesc: $desc
      first: $first
      after: $after
    ) {
      nodes {
        ...AuditEventRow
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
  }
`)

export const AdminAuditEventsCountQuery = graphql(`
  query AdminAuditEventsCount(
    $actorUserId: String
    $targetKind: AuditTargetKind
    $action: AuditEventAction
    $from: Datetime
    $to: Datetime
  ) {
    auditEventsCount(
      pActorUserId: $actorUserId
      pTargetKind: $targetKind
      pAction: $action
      pFrom: $from
      pTo: $to
    )
  }
`)

export const AdminActorOptionsQuery = graphql(`
  query AdminActorOptions($query: String, $first: Int) {
    searchActors(pQuery: $query, first: $first) {
      nodes {
        rowId
        name
        kind
      }
    }
  }
`)

export const AuditPublishChangeOptionFragment = graphql(`
  fragment AuditPublishChangeOption on AuditPublishChange {
    rowId
    operation
    label
    variantId
    variantName
    itemId
    collectionName
  }
`)

export const AuditPublishDetailQuery = graphql(`
  query AuditPublishDetail($auditId: UUID!, $focusId: UUID) {
    auditPublishDetail(auditId: $auditId) {
      rowId
      comment
      opCount
      appliedCount
      failedCount
      skippedCount
      affectedDocs
      contributorProfiles {
        nodes {
          rowId
          name
          image
          kind
        }
      }
      treeChangesDetail {
        add {
          targetId
        }
        move {
          targetId
        }
        renameSlug {
          targetId
          newSlug
        }
        updateMetadata {
          targetId
        }
        delete {
          targetId
        }
      }
      focused: changes(pTargetId: $focusId, first: 1) {
        nodes {
          ...AuditPublishChangeOption
        }
      }
      changes(first: 1) {
        totalCount
        nodes {
          ...AuditPublishChangeOption
        }
      }
    }
  }
`)

export const AuditPublishChangeOptionsQuery = graphql(`
  query AuditPublishChangeOptions(
    $auditId: UUID!
    $search: String
    $first: Int!
  ) {
    auditPublishDetail(auditId: $auditId) {
      rowId
      changes(pSearch: $search, first: $first) {
        nodes {
          ...AuditPublishChangeOption
        }
      }
    }
  }
`)

export const AuditPublishChangeDiffQuery = graphql(`
  query AuditPublishChangeDiff($rowId: UUID!) {
    auditPublishChange(rowId: $rowId) {
      rowId
      beforeDocumentHistory {
        rowId
        content
        metadata
      }
      afterDocumentHistory {
        rowId
        content
        metadata
      }
      beforeItemHistory {
        rowId
        data
      }
      afterItemHistory {
        rowId
        data
      }
    }
  }
`)
