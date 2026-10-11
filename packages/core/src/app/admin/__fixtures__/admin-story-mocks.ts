import { ApolloClient, HttpLink } from '@apollo/client'
import {
  type GraphQLQuery,
  type GraphQLResponseResolver,
  type GraphQLVariables,
  HttpResponse,
} from 'msw'

import type {
  AdminAuditEventsQuery,
  AdminAuditEventsQueryVariables,
  AdminAuthSettingsQuery,
  AdminIdentityProvidersQuery,
  AdminOauthClientsQuery,
  AdminUsersQuery,
  AuditPublishDetailQuery,
} from '#cms/static/__mocks__/msw.js'

import { createCmsCache } from '#cms/apollo'
import {
  mockAdminAuditEventsCountQueryBlocks,
  mockAdminAuditEventsQueryBlocks,
  mockAdminAuthSettingsQueryBlocks,
  mockAdminIdentityProvidersQueryBlocks,
  mockAdminActorOptionsQueryBlocks,
  mockAdminOauthClientsQueryBlocks,
  mockAdminUsersQueryBlocks,
  mockAuditPublishDetailQueryBlocks,
} from '#cms/static/__mocks__/msw.js'
import { ErrorCode } from '#errors'

export type StoryUser = NonNullable<
  NonNullable<AdminUsersQuery['searchManagedUsers']>['nodes'][number]
>
export type StoryProvider = NonNullable<
  NonNullable<AdminIdentityProvidersQuery['identityProviders']>['nodes'][number]
>
export type StoryClient = NonNullable<
  NonNullable<AdminOauthClientsQuery['managedOauthClients']>['nodes'][number]
>
export type StorySettings = NonNullable<
  AdminAuthSettingsQuery['currentAuthSettings']
>
export type StoryAuditEvent = NonNullable<
  NonNullable<AdminAuditEventsQuery['auditEvents']>['nodes'][number]
>
export type StoryPublishDetail = NonNullable<
  AuditPublishDetailQuery['auditPublishDetail']
>

export function createAdminStoryClient() {
  return new ApolloClient({
    link: new HttpLink({ uri: '/api/graphql' }),
    cache: createCmsCache(),
  })
}

export function storyUser(
  overrides: Partial<StoryUser> & { rowId: string },
): StoryUser {
  return {
    __typename: 'ManagedUser',
    id: `node:${overrides.rowId}`,
    name: overrides.rowId,
    email: `${overrides.rowId}@example.com`,
    image: null,
    role: 'user',
    status: 'active',
    banned: false,
    banReason: null,
    createdAt: '2026-05-01T09:00:00Z',
    lastSeenAt: '2026-06-01T10:00:00Z',
    hasPassword: true,
    linkedProviderIds: [],
    ...overrides,
  }
}

export const SAMPLE_USERS: StoryUser[] = [
  storyUser({
    rowId: 'user-admin',
    name: 'Ada Admin',
    email: 'admin@example.com',
    role: 'admin',
    linkedProviderIds: ['okta'],
  }),
  storyUser({
    rowId: 'user-grace',
    name: 'Grace Editor',
    email: 'grace@example.com',
    role: 'publisher',
  }),
  storyUser({
    rowId: 'user-linus',
    name: 'Linus Invited',
    email: 'linus@example.com',
    status: 'invited',
    hasPassword: false,
    lastSeenAt: null,
  }),
  storyUser({
    rowId: 'user-mallory',
    name: 'Mallory Banned',
    email: 'mallory@example.com',
    status: 'banned',
    banned: true,
    banReason: 'Spam',
  }),
]

export function storyProvider(
  overrides: Partial<StoryProvider> & { rowId: string },
): StoryProvider {
  return {
    __typename: 'IdentityProvider',
    id: `node:${overrides.rowId}`,
    providerId: overrides.rowId,
    displayName: overrides.rowId,
    issuer: `https://${overrides.rowId}.example.com`,
    enabled: true,
    allowedDomains: [],
    roleMapping: null,
    clientId: `${overrides.rowId}-client`,
    hasClientSecret: true,
    scopes: ['openid', 'email', 'profile'],
    pkce: true,
    callbackUrl: `https://cms.example.com/api/auth/sso/callback/${overrides.rowId}`,
    ...overrides,
  }
}

export const SAMPLE_PROVIDERS: StoryProvider[] = [
  storyProvider({
    rowId: 'google',
    displayName: 'Google',
    issuer: 'https://accounts.google.com',
    allowedDomains: ['example.com'],
  }),
  storyProvider({
    rowId: 'okta',
    displayName: 'Okta',
    enabled: false,
    roleMapping: {
      claim: 'groups',
      map: { 'cms-admins': 'admin' },
      default: 'user',
    },
  }),
]

export function storyClient(
  overrides: Partial<StoryClient> & { clientId: string },
): StoryClient {
  return {
    __typename: 'ManagedOauthClient',
    id: `node:${overrides.clientId}`,
    name: overrides.clientId,
    kind: 'machine',
    disabled: false,
    scopes: ['publish:read', 'content:read_published'],
    hasSecret: true,
    redirectUris: [],
    applicationType: null,
    skipConsent: false,
    tokenEndpointAuthMethod: 'client_secret_basic',
    jwks: null,
    jwksUri: null,
    createdAt: '2026-05-01T09:00:00Z',
    owner: null,
    ...overrides,
  }
}

export const SAMPLE_CLIENTS: StoryClient[] = [
  storyClient({ clientId: 'deploy-hook', name: 'Deploy hook' }),
  storyClient({
    clientId: 'intranet',
    name: 'Intranet',
    kind: 'app',
    scopes: ['openid', 'profile', 'email'],
    redirectUris: ['https://intranet.example.com/callback'],
    applicationType: 'web',
    skipConsent: true,
  }),
  storyClient({
    clientId: 'claude-desktop',
    name: 'Claude',
    kind: 'self_registered',
    hasSecret: false,
    scopes: ['content:read', 'asset:read'],
    owner: {
      __typename: 'UserProfile',
      rowId: 'user-grace',
      name: 'Grace Editor',
      image: null,
      kind: 'user',
    },
  }),
]

export const SAMPLE_SETTINGS: StorySettings = {
  __typename: 'AuthSetting',
  passwordSignInEnabled: true,
  passwordSignInBlockers: [],
  secondFactorRequired: false,
  canRequireSecondFactor: true,
  passkeySignInEnabled: true,
}

const GRACE = {
  __typename: 'UserProfile' as const,
  rowId: 'user-grace',
  name: 'Grace Editor',
  image: null,
  kind: 'user' as const,
}

const ADA = {
  __typename: 'UserProfile' as const,
  rowId: 'user-admin',
  name: 'Ada Admin',
  image: null,
  kind: 'user' as const,
}

const DEPLOY_HOOK = {
  __typename: 'UserProfile' as const,
  rowId: 'deploy-hook',
  name: 'Deploy hook',
  image: null,
  kind: 'machine' as const,
}

export const SAMPLE_AUDIT_EVENTS: StoryAuditEvent[] = [
  {
    __typename: 'AuditPublishEvent',
    id: 'node:audit-publish',
    rowId: 'audit-publish',
    occurredAt: '2026-09-01T10:00:05Z',
    targetKind: 'publish',
    action: 'publish_applied',
    auditAction: 'PUBLISH_APPLIED',
    targetId: 'publish-1',
    name: 'Autumn campaign',
    auditId: 'audit-publish',
    publishId: 'publish-1',
    summary: { opCount: 4, appliedCount: 4, failedCount: 0, skippedCount: 0 },
    actor: GRACE,
    viaClientId: null,
    viaClient: null,
  },
  {
    __typename: 'AuditPageEvent',
    id: 'node:op-about-published',
    rowId: 'op-about-published',
    occurredAt: '2026-09-01T10:00:00Z',
    targetKind: 'page',
    action: 'published',
    auditAction: null,
    targetId: 'node-about',
    name: 'About us',
    auditId: 'audit-publish',
    documentId: 'doc-about',
    nodeId: 'node-about',
    slugPath: 'company/about-us',
    nodeType: 'document',
    publishId: 'publish-1',
    variantId: 'doc-about',
    summary: { variantName: 'Default' },
    actor: GRACE,
    viaClientId: null,
    viaClient: null,
  },
  {
    __typename: 'AuditPageEvent',
    id: 'node:op-about-autumn-published',
    rowId: 'op-about-autumn-published',
    occurredAt: '2026-09-01T10:00:00Z',
    targetKind: 'page',
    action: 'published',
    auditAction: null,
    targetId: 'node-about',
    name: 'About us',
    auditId: 'audit-publish',
    documentId: 'doc-about',
    nodeId: 'node-about',
    slugPath: 'company/about-us',
    nodeType: 'document',
    publishId: 'publish-1',
    variantId: 'variant-about-autumn',
    summary: { variantName: 'Autumn' },
    actor: GRACE,
    viaClientId: null,
    viaClient: null,
  },
  {
    __typename: 'AuditSymbolEvent',
    id: 'node:op-header-renamed',
    rowId: 'op-header-renamed',
    occurredAt: '2026-09-01T09:59:00Z',
    targetKind: 'symbol',
    action: 'renamed',
    auditAction: null,
    targetId: 'node-header',
    name: 'Header',
    auditId: 'audit-publish',
    documentId: 'doc-header',
    nodeId: 'node-header',
    slugPath: 'site-header',
    nodeType: 'symbol',
    publishId: 'publish-1',
    variantId: null,
    summary: { newSlug: 'site-header', previousSlug: 'header' },
    actor: GRACE,
    viaClientId: 'claude-desktop',
    viaClient: { __typename: 'OauthClientProfile', name: 'Claude' },
  },
  {
    __typename: 'AuditPageEvent',
    id: 'node:op-pricing-created',
    rowId: 'op-pricing-created',
    occurredAt: '2026-08-31T09:00:00Z',
    targetKind: 'page',
    action: 'created',
    auditAction: null,
    targetId: 'node-pricing',
    name: 'Pricing',
    auditId: null,
    documentId: 'doc-pricing',
    nodeId: 'node-pricing',
    slugPath: 'pricing',
    nodeType: 'document',
    publishId: 'publish-draft',
    variantId: null,
    summary: { draft: true },
    actor: GRACE,
    viaClientId: null,
    viaClient: null,
  },
  {
    __typename: 'AuditAssetEvent',
    id: 'node:audit-asset-folder',
    rowId: 'audit-asset-folder',
    occurredAt: '2026-08-30T15:25:00Z',
    targetKind: 'asset',
    action: 'created',
    auditAction: 'ASSET_CREATED',
    targetId: 'node-campaign',
    name: 'Campaign',
    auditId: 'audit-asset-folder',
    assetId: null,
    nodeId: 'node-campaign',
    slugPath: 'campaign',
    nodeType: 'folder',
    summary: null,
    actor: ADA,
    viaClientId: null,
    viaClient: null,
  },
  {
    __typename: 'AuditAssetEvent',
    id: 'node:audit-asset',
    rowId: 'audit-asset',
    occurredAt: '2026-08-30T15:20:00Z',
    targetKind: 'asset',
    action: 'uploaded',
    auditAction: 'ASSET_UPLOADED',
    targetId: 'asset-hero',
    name: 'hero.png',
    auditId: 'audit-asset',
    assetId: 'asset-hero',
    nodeId: null,
    slugPath: 'campaign/hero.png',
    nodeType: 'asset',
    summary: null,
    actor: ADA,
    viaClientId: null,
    viaClient: null,
  },
  {
    __typename: 'AuditAssetEvent',
    id: 'node:audit-asset-import',
    rowId: 'audit-asset-import',
    occurredAt: '2026-08-30T15:10:00Z',
    targetKind: 'asset',
    action: 'uploaded',
    auditAction: 'ASSET_UPLOADED',
    targetId: 'asset-banner',
    name: 'banner.png',
    auditId: 'audit-asset-import',
    assetId: 'asset-banner',
    nodeId: null,
    slugPath: 'campaign/banner.png',
    nodeType: 'asset',
    summary: null,
    actor: DEPLOY_HOOK,
    viaClientId: null,
    viaClient: null,
  },
  {
    __typename: 'AuditUserEvent',
    id: 'node:audit-role',
    rowId: 'audit-role',
    occurredAt: '2026-08-29T08:00:00Z',
    targetKind: 'user',
    action: 'role_changed',
    auditAction: 'USER_ROLE_CHANGED',
    targetId: 'user-linus',
    name: 'Linus Invited',
    auditId: 'audit-role',
    targetUserId: 'user-linus',
    summary: {
      previousRole: 'user',
      role: 'publisher',
      email: 'linus@example.com',
    },
    actor: ADA,
    viaClientId: null,
    viaClient: null,
  },
  {
    __typename: 'AuditAuthSettingsEvent',
    id: 'node:audit-settings',
    rowId: 'audit-settings',
    occurredAt: '2026-08-28T08:00:00Z',
    targetKind: 'auth_settings',
    action: 'updated',
    auditAction: 'AUTH_SETTINGS_UPDATED',
    targetId: null,
    name: null,
    auditId: 'audit-settings',
    summary: { passwordSignInEnabled: false },
    actor: null,
    viaClientId: null,
    viaClient: null,
  },
]

export const SAMPLE_PUBLISH_DETAIL: StoryPublishDetail = {
  __typename: 'AuditPublishDetail',
  rowId: 'audit-publish',
  comment: 'Autumn campaign',
  opCount: 4,
  appliedCount: 4,
  failedCount: 0,
  skippedCount: 0,
  affectedDocs: ['doc-about', 'doc-header'],
  contributorProfiles: {
    __typename: 'UserProfileConnection',
    nodes: [GRACE, ADA],
  },
  treeChangesDetail: {
    __typename: 'AuditTreeChanges',
    add: [],
    move: [],
    renameSlug: [
      {
        __typename: 'AuditTreeChange',
        targetId: 'node-header',
        newSlug: 'site-header',
      },
    ],
    updateMetadata: [],
    delete: [],
  },
  contentDiffsList: [
    {
      __typename: 'AuditContentDiff',
      documentId: 'doc-about',
      variantId: 'doc-about',
      variantName: 'Default',
      before: { root: [{ type: 'heading', text: 'About' }] },
      after: {
        root: [
          { type: 'heading', text: 'About us' },
          { type: 'paragraph', text: 'We build things.' },
        ],
      },
      beforeMetadata: { name: 'About', type: 'page' },
      afterMetadata: { name: 'About us', type: 'page' },
    },
    {
      __typename: 'AuditContentDiff',
      documentId: 'doc-about',
      variantId: 'variant-about-autumn',
      variantName: 'Autumn',
      before: null,
      after: {
        root: [
          { type: 'heading', text: 'About us' },
          { type: 'paragraph', text: 'Autumn is our busiest season.' },
        ],
      },
      beforeMetadata: null,
      afterMetadata: { name: 'About us', type: 'page' },
    },
    {
      __typename: 'AuditContentDiff',
      documentId: 'doc-header',
      variantId: 'doc-header',
      variantName: 'Default',
      before: null,
      after: { root: [{ type: 'nav', items: ['Home', 'About'] }] },
      beforeMetadata: null,
      afterMetadata: { name: 'Header', type: 'symbol' },
    },
  ],
}

function matchesAuditFilters(
  event: StoryAuditEvent,
  variables: AdminAuditEventsQueryVariables,
) {
  const publishId = 'publishId' in event ? event.publishId : null
  const pairs: [unknown, unknown][] = [
    [event.targetKind, variables.targetKind],
    [event.action, variables.action],
    [event.actor?.rowId, variables.actorUserId],
    [publishId, variables.publishId],
  ]
  return pairs.every(
    ([value, expected]) => expected == null || value === expected,
  )
}

/** A GraphQL `INVALID_INPUT` rejection carrying one field error. */
export const invalidInput =
  <Q extends GraphQLQuery, V extends GraphQLVariables>(
    path: string,
    message: string,
  ): GraphQLResponseResolver<Q, V> =>
  () =>
    HttpResponse.json({
      errors: [
        {
          message: 'Invalid input',
          extensions: {
            code: ErrorCode.InvalidInput,
            fieldErrors: [{ path, message }],
          },
        },
      ],
    })

const pagedConnection = <TName extends string, TNode>(
  __typename: TName,
  nodes: TNode[],
) => ({
  __typename,
  nodes,
  pageInfo: {
    __typename: 'PageInfo' as const,
    hasNextPage: false,
    endCursor: null,
  },
  totalCount: nodes.length,
})

function actorProfiles(query: string) {
  const actors = [
    ...SAMPLE_USERS.map((user) => ({
      rowId: user.rowId,
      name: user.name,
      kind: 'user' as const,
      search: `${user.name} ${user.email}`,
    })),
    { ...DEPLOY_HOOK, search: DEPLOY_HOOK.name },
  ]
  return actors
    .filter((actor) => actor.search.toLowerCase().includes(query))
    .map(({ rowId, name, kind }) => ({
      __typename: 'UserProfile' as const,
      rowId,
      name,
      kind,
    }))
}

export function adminHandlers(
  data: {
    users?: () => StoryUser[]
    providers?: () => StoryProvider[]
    clients?: () => StoryClient[]
    settings?: () => StorySettings
    auditEvents?: (
      variables: AdminAuditEventsQueryVariables,
    ) => StoryAuditEvent[]
    publishDetail?: () => StoryPublishDetail | null
  } = {},
) {
  const auditEvents = (variables: AdminAuditEventsQueryVariables) =>
    data.auditEvents?.(variables) ??
    SAMPLE_AUDIT_EVENTS.filter((event) => matchesAuditFilters(event, variables))

  return [
    mockAdminUsersQueryBlocks(() =>
      HttpResponse.json({
        data: {
          searchManagedUsers: pagedConnection(
            'ManagedUserConnection',
            data.users?.() ?? SAMPLE_USERS,
          ),
        },
      }),
    ),
    mockAdminIdentityProvidersQueryBlocks(() =>
      HttpResponse.json({
        data: {
          identityProviders: {
            __typename: 'IdentityProviderConnection' as const,
            nodes: data.providers?.() ?? SAMPLE_PROVIDERS,
          },
        },
      }),
    ),
    mockAdminOauthClientsQueryBlocks(() =>
      HttpResponse.json({
        data: {
          managedOauthClients: {
            __typename: 'ManagedOauthClientConnection' as const,
            nodes: data.clients?.() ?? SAMPLE_CLIENTS,
          },
        },
      }),
    ),
    mockAdminAuthSettingsQueryBlocks(() =>
      HttpResponse.json({
        data: { currentAuthSettings: data.settings?.() ?? SAMPLE_SETTINGS },
      }),
    ),
    mockAdminActorOptionsQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          searchActors: {
            __typename: 'UserProfileConnection' as const,
            nodes: actorProfiles((variables.query ?? '').toLowerCase()),
          },
        },
      }),
    ),
    mockAdminAuditEventsQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: {
          auditEvents: pagedConnection(
            'AuditEventConnection',
            auditEvents(variables),
          ),
        },
      }),
    ),
    mockAdminAuditEventsCountQueryBlocks(({ variables }) =>
      HttpResponse.json({
        data: { auditEventsCount: auditEvents(variables).length },
      }),
    ),
    mockAuditPublishDetailQueryBlocks(() =>
      HttpResponse.json({
        data: {
          auditPublishDetail: data.publishDetail
            ? data.publishDetail()
            : SAMPLE_PUBLISH_DETAIL,
        },
      }),
    ),
  ]
}
