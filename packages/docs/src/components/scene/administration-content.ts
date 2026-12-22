import type {
  AuditEventRowFragment,
  ManagedUserRowFragment,
  OauthClientRowFragment,
} from '@rblocks/core/internal/gql/graphql.js'

import {
  AdminAuditEventsCountQuery,
  AdminAuditEventsQuery,
  AdminOauthClientsQuery,
  AdminUsersQuery,
} from '@rblocks/core/internal/app/admin/operations.js'

import { EVENT_FOLDER_ID, EVENT_IMAGES } from '../cms-mock/event-assets'
import { lastPage, mockOperation } from '../cms-mock/mock-operation'
import { publishedTitle } from './collections-content'
import { editorSession } from './editor-session'

const EDITOR_ID = editorSession.user.id

const user = (
  rowId: string,
  name: string,
  fields: Partial<ManagedUserRowFragment> &
    Pick<ManagedUserRowFragment, 'role' | 'createdAt' | 'lastSeenAt'>,
): ManagedUserRowFragment => ({
  __typename: 'ManagedUser',
  id: `user:${rowId}`,
  rowId,
  name,
  email: `${rowId}@example.com`,
  image: null,
  status: 'active',
  banned: false,
  banReason: null,
  hasPassword: false,
  linkedProviderIds: ['google'],
  ...fields,
})

const users = [
  user('jonas', 'Jonas Reuter', {
    role: 'publisher',
    createdAt: '2026-11-24T09:00:00Z',
    lastSeenAt: '2026-12-21T16:40:00Z',
  }),
  user('aiko', 'Aiko Mori', {
    role: 'user',
    createdAt: '2026-11-20T09:00:00Z',
    lastSeenAt: '2026-12-22T08:05:00Z',
  }),
  user('lena', 'Lena Brandt', {
    role: 'publisher',
    createdAt: '2026-11-18T09:00:00Z',
    lastSeenAt: '2026-12-20T11:30:00Z',
  }),
  user(EDITOR_ID, 'Mara Lindt', {
    email: 'mara@example.com',
    role: 'admin',
    hasPassword: true,
    createdAt: '2026-11-16T09:00:00Z',
    lastSeenAt: '2026-12-22T09:10:00Z',
  }),
]

export const INVITED_EMAIL = 'priya@example.com'

const invitedUser = user('priya', 'Priya Nair', {
  email: INVITED_EMAIL,
  role: 'user',
  status: 'invited',
  linkedProviderIds: [],
  createdAt: '2026-12-22T09:12:00Z',
  lastSeenAt: null,
})

const client = (
  clientId: string,
  name: string,
  fields: Partial<OauthClientRowFragment> &
    Pick<OauthClientRowFragment, 'kind' | 'scopes'>,
): OauthClientRowFragment => ({
  __typename: 'ManagedOauthClient',
  id: `client:${clientId}`,
  clientId,
  name,
  disabled: false,
  hasSecret: true,
  redirectUris: [],
  applicationType: null,
  skipConsent: false,
  sessionHandoff: null,
  tokenEndpointAuthMethod: 'client_secret_basic',
  jwks: null,
  jwksUri: null,
  createdAt: '2026-12-01T09:00:00Z',
  owner: null,
  ...fields,
})

const profile = (rowId: string, name: string) => ({
  __typename: 'UserProfile' as const,
  rowId,
  name,
  image: null,
  kind: 'user' as const,
})

const mara = profile(EDITOR_ID, 'Mara Lindt')
const lena = profile('lena', 'Lena Brandt')

const clients = [
  client('claude', 'Claude', {
    kind: 'self_registered',
    scopes: ['content:read', 'content:write', 'asset:read'],
    hasSecret: false,
    owner: mara,
  }),
  client('ticket-shop', 'Ticket shop', {
    kind: 'app',
    scopes: ['openid', 'profile', 'email'],
    redirectUris: ['https://tickets.example.com/callback'],
    applicationType: 'web',
  }),
  client('deploy-hook', 'Deploy hook', {
    kind: 'machine',
    scopes: ['publish:read', 'content:read_published'],
  }),
]

const auditBase = (rowId: string, occurredAt: string, actor = mara) => ({
  id: `audit:${rowId}`,
  rowId,
  auditId: null,
  auditAction: null,
  occurredAt,
  summary: null,
  actor,
  viaClientId: null,
  viaClient: null,
})

const uploaded = (index: number, occurredAt: string): AuditEventRowFragment => {
  const { id, filename } = EVENT_IMAGES[index]!
  return {
    ...auditBase(id, occurredAt, lena),
    __typename: 'AuditAssetEvent',
    targetKind: 'asset',
    action: 'uploaded',
    targetId: id,
    name: filename,
    assetId: id,
    nodeId: EVENT_FOLDER_ID,
    slugPath: `berlin/${filename}`,
    nodeType: 'asset',
  }
}

const auditEvents: AuditEventRowFragment[] = [
  {
    ...auditBase('invited', '2026-12-22T09:12:00Z'),
    __typename: 'AuditUserEvent',
    targetKind: 'user',
    action: 'invited',
    targetId: invitedUser.rowId,
    name: invitedUser.name,
    targetUserId: invitedUser.rowId,
    summary: { email: INVITED_EMAIL },
  },
  {
    ...auditBase('talk', '2026-12-22T09:04:00Z'),
    __typename: 'AuditCollectionItemEvent',
    targetKind: 'collection_item',
    action: 'published',
    targetId: 'talk',
    name: publishedTitle,
    publishId: 'publish',
    summary: { collection: 'talks' },
  },
  uploaded(5, '2026-12-22T08:51:00Z'),
  uploaded(4, '2026-12-22T08:51:00Z'),
  {
    ...auditBase('page', '2026-12-21T15:20:00Z'),
    __typename: 'AuditPageEvent',
    targetKind: 'page',
    action: 'created',
    targetId: 'conference',
    name: 'Conference',
    documentId: 'conference',
    nodeId: 'conference',
    slugPath: 'conference',
    nodeType: 'document',
    publishId: null,
    variantId: null,
    viaClientId: 'claude',
    viaClient: { __typename: 'OauthClientProfile', name: 'Claude' },
  },
  {
    ...auditBase('consent', '2026-12-21T15:02:00Z'),
    __typename: 'AuditOauthClientEvent',
    targetKind: 'oauth_client',
    action: 'consent_granted',
    targetId: 'claude',
    name: 'Claude',
    targetClientId: 'claude',
    targetUserId: EDITOR_ID,
  },
]

/** Answers the queries of the administration; `isInvited` tells whether the invitation has been sent. */
export const administrationOperations = (isInvited: () => boolean) => [
  mockOperation(AdminUsersQuery, () => {
    const nodes = isInvited() ? [invitedUser, ...users] : users
    return {
      searchManagedUsers: {
        __typename: 'ManagedUserConnection' as const,
        nodes,
        pageInfo: lastPage,
        totalCount: nodes.length,
      },
    }
  }),
  mockOperation(AdminOauthClientsQuery, () => ({
    managedOauthClients: {
      __typename: 'ManagedOauthClientConnection' as const,
      nodes: clients,
    },
  })),
  mockOperation(AdminAuditEventsQuery, () => ({
    auditEvents: {
      __typename: 'AuditEventConnection' as const,
      nodes: auditEvents,
      pageInfo: lastPage,
    },
  })),
  mockOperation(AdminAuditEventsCountQuery, () => ({
    auditEventsCount: auditEvents.length,
  })),
]
