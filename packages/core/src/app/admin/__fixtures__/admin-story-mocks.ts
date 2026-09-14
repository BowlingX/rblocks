import { ApolloClient, HttpLink } from '@apollo/client'
import { HttpResponse } from 'msw'

import type {
  AdminAuthSettingsQuery,
  AdminIdentityProvidersQuery,
  AdminOauthClientsQuery,
  AdminUsersQuery,
} from '#cms/static/__mocks__/msw.js'

import { createCmsCache } from '#cms/apollo'
import {
  mockAdminAuthSettingsQueryBlocks,
  mockAdminIdentityProvidersQueryBlocks,
  mockAdminOauthClientsQueryBlocks,
  mockAdminUsersQueryBlocks,
} from '#cms/static/__mocks__/msw.js'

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
    tokenEndpointAuthMethod: 'client_secret_post',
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

export function adminHandlers(
  data: {
    users?: () => StoryUser[]
    providers?: () => StoryProvider[]
    clients?: () => StoryClient[]
    settings?: () => StorySettings
  } = {},
) {
  return [
    mockAdminUsersQueryBlocks(() => {
      const nodes = data.users?.() ?? SAMPLE_USERS
      return HttpResponse.json({
        data: {
          searchManagedUsers: {
            __typename: 'ManagedUserConnection' as const,
            nodes,
            pageInfo: {
              __typename: 'PageInfo' as const,
              hasNextPage: false,
              endCursor: null,
            },
            totalCount: nodes.length,
          },
        },
      })
    }),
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
  ]
}
