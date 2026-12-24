/* eslint-disable */
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core';
/** Internal type. DO NOT USE DIRECTLY. */
type Exact<T extends { [key: string]: unknown }> = { [K in keyof T]: T[K] };
/** Internal type. DO NOT USE DIRECTLY. */
export type Incremental<T> = T | { [P in keyof T]?: P extends ' $fragmentName' | '__typename' ? T[P] : never };
/** `machine` for an OAuth machine client acting as itself, `user` for a person. */
export type ActorKind =
  | 'machine'
  | 'user';

/** A compass point on the edge of an image, where the watermark is placed. */
export type AssetAnchor =
  | 'e'
  | 'n'
  | 'ne'
  | 'nw'
  | 's'
  | 'se'
  | 'sw'
  | 'w';

/** Media category of an asset, fixed at upload start. */
export type AssetCategory =
  | 'image'
  | 'other'
  | 'video';

/** Progress of the automatic classification. `skipped` when no classifier is configured or the type is not classifiable. */
export type AssetClassificationStatus =
  | 'completed'
  | 'failed'
  | 'pending'
  | 'skipped';

export type AssetDeliveryRequest = {
  /** Id of the asset to resolve. */
  id: string;
  /**
   * Per-placement imgproxy options (e.g. `c:0.5:0:fp:0.25:0.5/rot:90`)
   * plus an optional watermark override (`wmp:off`, `wmp:on`,
   * `wmp:on:<anchor>` or `wmp:<anchor>`; without it the asset decides),
   * applied after `image.transform` and validated against the same
   * allowlist. Echoed back on the row, so one asset can be requested
   * several times with different edits and each result paired with its
   * request. A request with invalid options is skipped.
   */
  transform?: string | null | undefined;
};

/**
 * Why an asset entered the `failed` state: the file exceeded the size or pixel
 * limit, the file content did not match its declared type, or processing crashed
 * (`processing_error` is retryable).
 */
export type AssetErrorReason =
  | 'mime_mismatch'
  | 'processing_error'
  | 'too_large';

/** Sort field for the asset gallery listing. `natural` follows the tree order (sibling order indexes). */
export type AssetGallerySort =
  | 'content_type'
  | 'created_at'
  | 'name'
  | 'natural'
  | 'size';

/** Upload lifecycle: `pending` → `uploaded` → `processing` → `ready` or `failed`; `expired` marks reaped stale uploads. */
export type AssetState =
  | 'expired'
  | 'failed'
  | 'pending'
  | 'processing'
  | 'ready'
  | 'uploaded';

export type AssetTreeNodeType =
  | 'asset'
  | 'folder';

export type AssetUploadPartInput = {
  etag: string;
  partNumber: number;
};

export type AuditAction =
  | 'ASSET_CREATED'
  | 'ASSET_DELETED'
  | 'ASSET_METADATA_UPDATED'
  | 'ASSET_MOVED'
  | 'ASSET_PURGED'
  | 'ASSET_RENAMED'
  | 'ASSET_REPLACED'
  | 'ASSET_UPDATED'
  | 'ASSET_UPLOADED'
  | 'ASSET_VERSION_RESTORED'
  | 'AUTH_SETTINGS_UPDATED'
  | 'COLLECTION_ITEM_CREATED'
  | 'COLLECTION_ITEM_DELETED'
  | 'COLLECTION_ITEM_MOVED'
  | 'COLLECTION_ITEM_PURGED'
  | 'COLLECTION_ITEM_RESTORED'
  | 'COLLECTION_ITEM_UPDATED'
  | 'IDENTITY_PROVIDER_CREATED'
  | 'IDENTITY_PROVIDER_DELETED'
  | 'IDENTITY_PROVIDER_UPDATED'
  | 'INVITE_RESENT'
  | 'INVITE_REVOKED'
  | 'OAUTH_CLIENT_CREATED'
  | 'OAUTH_CLIENT_DELETED'
  | 'OAUTH_CLIENT_SECRET_ROTATED'
  | 'OAUTH_CLIENT_UPDATED'
  | 'OAUTH_CONSENT_GRANTED'
  | 'OAUTH_CONSENT_REVOKED'
  | 'PAGE_PURGED'
  | 'PUBLISH_APPLIED'
  | 'PUBLISH_FAILED'
  | 'SYMBOL_PURGED'
  | 'TEMPLATE_CREATED'
  | 'TEMPLATE_DELETED'
  | 'TEMPLATE_MOVED'
  | 'TEMPLATE_PURGED'
  | 'TEMPLATE_RENAMED'
  | 'TEMPLATE_UPDATED'
  | 'USER_BANNED'
  | 'USER_CREATED'
  | 'USER_DELETED'
  | 'USER_INVITED'
  | 'USER_ROLE_CHANGED'
  | 'USER_SESSIONS_REVOKED'
  | 'USER_UNBANNED'
  | 'VARIANT_CREATED'
  | 'VARIANT_DELETED'
  | 'VARIANT_UPDATED';

/** What happened, normalised across target kinds so one filter covers the whole timeline. */
export type AuditEventAction =
  | 'banned'
  | 'consent_granted'
  | 'consent_revoked'
  | 'created'
  | 'deleted'
  | 'invite_resent'
  | 'invite_revoked'
  | 'invited'
  | 'moved'
  | 'publish_applied'
  | 'publish_failed'
  | 'published'
  | 'purged'
  | 'renamed'
  | 'replaced'
  | 'restored'
  | 'role_changed'
  | 'secret_rotated'
  | 'sessions_revoked'
  | 'unbanned'
  | 'unpublished'
  | 'updated'
  | 'uploaded';

/** Sort field for the audit timeline. `actor` orders by the acting user's name, system actions last. */
export type AuditEventSort =
  | 'action'
  | 'actor'
  | 'occurred_at'
  | 'target_kind';

/**
 * What an audit event happened to. `page` and `symbol` events, except their
 * permanent deletion from the trash, and `collection_item` events of a publish are
 * derived from publish operations, the rest from `AuditLog` rows.
 */
export type AuditTargetKind =
  | 'asset'
  | 'auth_settings'
  | 'collection_item'
  | 'identity_provider'
  | 'oauth_client'
  | 'page'
  | 'publish'
  | 'symbol'
  | 'template'
  | 'user'
  | 'variant';

/** One read of `collectionItemsBatch`, with the arguments of `collectionItemsList`. */
export type CollectionItemsRead = {
  after?: string | null | undefined;
  collection: string;
  desc?: boolean | null | undefined;
  filter?: unknown;
  first?: number | null | undefined;
  offset?: number | null | undefined;
  search?: string | null | undefined;
  sort?: string | null | undefined;
};

/** One read of `referencedBy`: the items of `collection` whose indexed reference field `field` points at the item, or with `within` at it or an item below it in its tree, ordered by `sort` like `collectionItemsList`. */
export type CollectionReferrersRead = {
  collection: string;
  desc?: boolean | null | undefined;
  field: string;
  /** The top-level fields each referring item's `data` holds; all fields when null. */
  fields?: Array<string> | null | undefined;
  /** At most 50; defaults to 10. */
  first?: number | null | undefined;
  sort?: string | null | undefined;
  within?: boolean | null | undefined;
};

export type CreateAssetReplacementUploadInput = {
  /** The asset whose file is replaced. It keeps its id, name, folder and metadata. */
  assetId: string;
  contentType: string;
  filename: string;
  sizeBytes: string;
};

export type CreateAssetUploadInput = {
  contentType: string;
  filename: string;
  name?: string | null | undefined;
  orderIndex?: string | null | undefined;
  /** Parent folder; null places the asset at the tree root. */
  parentId?: string | null | undefined;
  sizeBytes: string;
  slug: string;
};

export type CreateAvatarUploadInput = {
  contentType: string;
  sizeBytes: string;
};

export type CreatePageInput = {
  /** Id of the new document; null generates one. */
  documentId?: string | null | undefined;
  /** Top-level properties to set, default the keys of `properties`; a named property `properties` lacks is removed. */
  fields?: Array<string> | null | undefined;
  name: string;
  /** Fractional sibling key; null places the page after the last child of its parent. */
  orderIndex?: string | null | undefined;
  /** Page or folder to create the page under; null creates it at the root. */
  parentId?: string | null | undefined;
  /** Values of the properties to set, over the template's. The app validates them against its document type; the backend stores them as given. */
  properties?: unknown;
  /** Empty only for the homepage, a page at the root. */
  slug: string;
  /** Document id of the template whose content and properties the page starts from. */
  templateId?: string | null | undefined;
  /** Document type of a blank page. A page from a template takes the template's type. */
  type?: string | null | undefined;
};

export type CreateSymbolInput = {
  /** Id of the new document; null generates one. */
  documentId?: string | null | undefined;
  name: string;
  /** Fractional sibling key; null places the symbol after the last child of its parent. */
  orderIndex?: string | null | undefined;
  /** Folder to create the symbol in; null creates it at the root. */
  parentId?: string | null | undefined;
  slug: string;
};

export type CreateTemplateInput = {
  /** Id of the new document; null generates one. */
  documentId?: string | null | undefined;
  /** Top-level properties to set, default the keys of `properties`; a named property `properties` lacks is removed. */
  fields?: Array<string> | null | undefined;
  name: string;
  /** Fractional sibling key; null places the template after the last child of its parent. */
  orderIndex?: string | null | undefined;
  /** Folder to create the template in; null creates it at the root. */
  parentId?: string | null | undefined;
  /** Values of the properties to set, over the template's. The app validates them against its document type; the backend stores them as given. */
  properties?: unknown;
  slug: string;
  /** Document id of the template whose content and properties the new one starts from. */
  templateId?: string | null | undefined;
  /** Document type of a blank template. A template from another one takes its type. */
  type?: string | null | undefined;
};

/** One read of `documentItemsBatch`, with the arguments of `documentItemsList`. */
export type DocumentItemsRead = {
  after?: string | null | undefined;
  context?: DocumentVariantContextInput | null | undefined;
  desc?: boolean | null | undefined;
  fields?: Array<string> | null | undefined;
  filter?: unknown;
  first?: number | null | undefined;
  offset?: number | null | undefined;
  sort?: string | null | undefined;
};

/**
 * A condition to be used against `DocumentPublishHistory` object types. All fields
 * are tested for equality and combined with a logical ‘and.’
 */
export type DocumentPublishHistoryCondition = {
  /** Checks for equality with the object’s `createdAt` field. */
  createdAt?: string | null | undefined;
  /** Checks for equality with the object’s `documentId` field. */
  documentId?: string | null | undefined;
  /** Checks for equality with the object’s `rowId` field. */
  rowId?: string | null | undefined;
  /** Checks for equality with the object’s `variantId` field. */
  variantId?: string | null | undefined;
};

export type DocumentStatus =
  | 'changed'
  | 'draft'
  | 'published';

export type DocumentTreeNodeType =
  | 'document'
  | 'folder';

/** An input for mutations affecting `DocumentVariantContext` */
export type DocumentVariantContextInput = {
  /** The moment whose variants a read shows; now when null. */
  at?: string | null | undefined;
  /** Up to 100 variant ids that win for their own document. */
  variants?: Array<string | null | undefined> | null | undefined;
};

export type IdentityProviderConfigInput = {
  allowedDomains?: Array<string> | null | undefined;
  clientId: string;
  /** Omit or pass null on update to keep the stored secret. */
  clientSecret?: string | null | undefined;
  discoveryEndpoint?: string | null | undefined;
  displayName: string;
  enabled?: boolean | null | undefined;
  issuer: string;
  pkce?: boolean | null | undefined;
  /** Stable slug that becomes part of the callback URL; 2 to 63 lowercase letters, digits and dashes. Ignored on update; "credential" is reserved. */
  providerId: string;
  roleMapping?: unknown;
  scopes?: Array<string> | null | undefined;
};

export type ImageDeliveryInput = {
  /**
   * Raw imgproxy processing options applied to every rendition (e.g.
   * `rs:fill:0:400/q:80`), validated against the transform modifier
   * schemas server-side. A per-rendition `w:` segment is appended after
   * these, and the output format defaults to `f:webp` when no format
   * option is given. Invalid options fail the request.
   */
  transform?: string | null | undefined;
  /**
   * Responsive widths (px). The largest becomes the default `src`; all
   * become `sources` entries. Defaults to a standard responsive set.
   */
  widths?: Array<number> | null | undefined;
};

export type InvitationInput = {
  email: string;
  /** Display name; defaults to the part of the email before the @. */
  name?: string | null | undefined;
  role?: UserRole | null | undefined;
};

/** Sort field for the user administration listing. */
export type ManagedUserSort =
  | 'created_at'
  | 'email'
  | 'last_seen_at'
  | 'name'
  | 'role'
  | 'status';

/**
 * Lifecycle of a managed user: `invited` while the invitation link is valid,
 * `invite_expired` once it lapsed before a password, provider or passkey was set
 * up, `banned` while a ban is in force, otherwise `active`.
 */
export type ManagedUserStatus =
  | 'active'
  | 'banned'
  | 'invite_expired'
  | 'invited';

/**
 * A `machine` client holds `client_credentials` and needs no redirect URI;
 * an `app` client signs users in through the authorization-code flow and
 * needs at least one. `self_registered` cannot be created here.
 */
export type OauthClientInput = {
  /** App clients only. `web` requires https; `native` allows loopback and private-use schemes. */
  applicationType?: string | null | undefined;
  clientId?: string | null | undefined;
  /** App clients only. A confidential client gets a secret; a public one authenticates with PKCE alone. */
  confidential?: boolean | null | undefined;
  /** Machine clients only. Public JWK Set (or single JWK) for `private_key_jwt` assertions; the client then gets no secret. */
  jwks?: unknown;
  /** Machine clients only. An https URL on a trusted origin serving the JWK Set. Excludes `jwks`. */
  jwksUri?: string | null | undefined;
  kind: OauthClientKind;
  name?: string | null | undefined;
  /** App clients only. Matched exactly at sign-in, apart from the port of a loopback URI. */
  redirectUris?: Array<string> | null | undefined;
  scopes?: Array<string> | null | undefined;
  /** Native app clients only. Lets the app trade its access token for a session in its web views. */
  sessionHandoff?: boolean | null | undefined;
  /** App clients only. Skips the consent screen; for first-party apps. */
  skipConsent?: boolean | null | undefined;
};

/**
 * `machine` clients authenticate with their own credentials (client_credentials),
 * `app` clients act on behalf of a consenting user, `self_registered` clients
 * registered themselves dynamically (for example MCP connectors),
 * `resource_server` clients exchange tokens issued for them for backend tokens
 * (RFC 8693), as a separately hosted MCP endpoint does.
 */
export type OauthClientKind =
  | 'app'
  | 'machine'
  | 'resource_server'
  | 'self_registered';

/** Fields of an existing client an admin may change. The secret is untouched. */
export type OauthClientUpdateInput = {
  /** Replaces the public keys of a `private_key_jwt` client; include the old key while clients switch over. */
  jwks?: unknown;
  /** Replaces the key source of a `private_key_jwt` client with a URL serving its JWK Set. Excludes `jwks`. */
  jwksUri?: string | null | undefined;
  name?: string | null | undefined;
  redirectUris?: Array<string> | null | undefined;
  scopes?: Array<string> | null | undefined;
  /** Provisioned native app clients only. Lets the app trade its access token for a session in its web views. */
  sessionHandoff?: boolean | null | undefined;
  skipConsent?: boolean | null | undefined;
};

/**
 * Why password sign-in cannot be switched off right now: no identity provider is
 * enabled, or no active admin has an account linked to an enabled provider.
 */
export type PasswordSignInBlocker =
  | 'no_admin_with_external_account'
  | 'no_enabled_provider';

export type PublishHistoryAction =
  | 'publish'
  | 'unpublish';

export type PublishOpKind =
  | 'add'
  | 'delete'
  | 'move'
  | 'publish_content'
  | 'rename_slug'
  | 'unpublish'
  | 'update_metadata';

export type PublishOpStatus =
  | 'applied'
  | 'failed'
  | 'pending'
  | 'skipped';

export type PublishStatus =
  | 'applied'
  | 'applying'
  | 'draft'
  | 'failed'
  | 'pending';

export type PublishTreeKind =
  | 'collection'
  | 'document'
  | 'symbol';

/** What content references: a `symbol` it embeds, an `asset` it places, a document it has a `link` to, or a collection `item`. */
export type ReferenceKind =
  | 'asset'
  | 'item'
  | 'link'
  | 'symbol';

export type SymbolTreeNodeType =
  | 'folder'
  | 'symbol';

export type TemplateTreeNodeType =
  | 'folder'
  | 'template';

/**
 * Every content tree, including the asset tree, which never publishes.
 * `publish_tree_kind` holds the trees that publish, plus collections.
 */
export type TreeKind =
  | 'asset'
  | 'document'
  | 'symbol'
  | 'template';

/** Why a slug cannot be used: the error code creating or renaming the node would answer with. */
export type TreeSlugProblem =
  | 'HOMEPAGE_NESTING'
  | 'HOMEPAGE_TAKEN'
  | 'INVALID_SLUG'
  | 'SLUG_CONFLICT'
  | 'TREE_PARENT_MISSING';

/** Application role of a user. Mirrors the roles in `src/lib/permissions.ts`. */
export type UserRole =
  | 'admin'
  | 'publisher'
  | 'user';

export type ManagedUserRowFragment = { __typename: 'ManagedUser', id: string, rowId: string, name: string | null, email: string | null, image: string | null, role: UserRole | null, status: ManagedUserStatus | null, banned: boolean | null, banReason: string | null, createdAt: string | null, lastSeenAt: string | null, hasPassword: boolean | null, linkedProviderIds: Array<string | null> | null } & { ' $fragmentName'?: 'ManagedUserRowFragment' };

export type AdminUsersQueryVariables = Exact<{
  query?: string | null | undefined;
  role?: UserRole | null | undefined;
  status?: ManagedUserStatus | null | undefined;
  sort?: ManagedUserSort | null | undefined;
  desc?: boolean | null | undefined;
  first?: number | null | undefined;
  after?: string | null | undefined;
}>;


export type AdminUsersQuery = { searchManagedUsers: { __typename: 'ManagedUserConnection', totalCount: number, nodes: Array<(
      { __typename: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } | null };

export type InviteUserMutationVariables = Exact<{
  input: InvitationInput;
}>;


export type InviteUserMutation = { inviteUser: { __typename: 'InviteUserPayload', user: (
      { __typename: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type ResendInviteMutationVariables = Exact<{
  userId: string;
}>;


export type ResendInviteMutation = { resendInvite: { __typename: 'InviteUserPayload', user: (
      { __typename: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type RevokeInviteMutationVariables = Exact<{
  userId: string;
}>;


export type RevokeInviteMutation = { revokeInvite: { __typename: 'RevokeInvitePayload', result: boolean | null } | null };

export type SetUserRoleMutationVariables = Exact<{
  userId: string;
  role: UserRole;
}>;


export type SetUserRoleMutation = { setUserRole: { __typename: 'SetUserRolePayload', result: (
      { __typename: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type BanUserMutationVariables = Exact<{
  userId: string;
  reason?: string | null | undefined;
  expiresAt?: string | null | undefined;
}>;


export type BanUserMutation = { banUser: { __typename: 'BanUserPayload', result: (
      { __typename: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type UnbanUserMutationVariables = Exact<{
  userId: string;
}>;


export type UnbanUserMutation = { unbanUser: { __typename: 'UnbanUserPayload', result: (
      { __typename: 'ManagedUser' }
      & { ' $fragmentRefs'?: { 'ManagedUserRowFragment': ManagedUserRowFragment } }
    ) | null } | null };

export type RevokeUserSessionsMutationVariables = Exact<{
  userId: string;
}>;


export type RevokeUserSessionsMutation = { revokeUserSessions: { __typename: 'RevokeUserSessionsPayload', result: number | null } | null };

export type DeleteUserMutationVariables = Exact<{
  userId: string;
}>;


export type DeleteUserMutation = { deleteUser: { __typename: 'DeleteUserPayload', result: boolean | null } | null };

export type IdentityProviderRowFragment = { __typename: 'IdentityProvider', id: string, rowId: string, providerId: string | null, displayName: string | null, issuer: string | null, enabled: boolean | null, allowedDomains: Array<string | null> | null, roleMapping: unknown, clientId: string | null, hasClientSecret: boolean | null, scopes: Array<string | null> | null, pkce: boolean | null, callbackUrl: string } & { ' $fragmentName'?: 'IdentityProviderRowFragment' };

export type AdminIdentityProvidersQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminIdentityProvidersQuery = { identityProviders: { __typename: 'IdentityProviderConnection', nodes: Array<(
      { __typename: 'IdentityProvider' }
      & { ' $fragmentRefs'?: { 'IdentityProviderRowFragment': IdentityProviderRowFragment } }
    ) | null> } | null };

export type CreateIdentityProviderMutationVariables = Exact<{
  input: IdentityProviderConfigInput;
}>;


export type CreateIdentityProviderMutation = { createIdentityProvider: { __typename: 'IdentityProviderPayload', identityProvider: (
      { __typename: 'IdentityProvider' }
      & { ' $fragmentRefs'?: { 'IdentityProviderRowFragment': IdentityProviderRowFragment } }
    ) | null } | null };

export type UpdateIdentityProviderMutationVariables = Exact<{
  id: string;
  input: IdentityProviderConfigInput;
}>;


export type UpdateIdentityProviderMutation = { updateIdentityProvider: { __typename: 'IdentityProviderPayload', identityProvider: (
      { __typename: 'IdentityProvider' }
      & { ' $fragmentRefs'?: { 'IdentityProviderRowFragment': IdentityProviderRowFragment } }
    ) | null } | null };

export type SetIdentityProviderEnabledMutationVariables = Exact<{
  id: string;
  enabled: boolean;
}>;


export type SetIdentityProviderEnabledMutation = { setIdentityProviderEnabled: { __typename: 'SetIdentityProviderEnabledPayload', result: (
      { __typename: 'IdentityProvider' }
      & { ' $fragmentRefs'?: { 'IdentityProviderRowFragment': IdentityProviderRowFragment } }
    ) | null } | null };

export type DeleteIdentityProviderMutationVariables = Exact<{
  id: string;
}>;


export type DeleteIdentityProviderMutation = { deleteIdentityProvider: { __typename: 'DeleteIdentityProviderPayload', result: boolean | null } | null };

export type OauthClientRowFragment = { __typename: 'ManagedOauthClient', id: string, clientId: string, name: string | null, kind: OauthClientKind | null, disabled: boolean | null, scopes: Array<string | null> | null, hasSecret: boolean | null, redirectUris: Array<string | null> | null, applicationType: string | null, skipConsent: boolean | null, sessionHandoff: boolean | null, tokenEndpointAuthMethod: string | null, jwks: unknown, jwksUri: string | null, createdAt: string | null, owner: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null } & { ' $fragmentName'?: 'OauthClientRowFragment' };

export type AdminOauthClientsQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminOauthClientsQuery = { managedOauthClients: { __typename: 'ManagedOauthClientConnection', nodes: Array<(
      { __typename: 'ManagedOauthClient' }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null> } | null };

export type CreateOauthClientMutationVariables = Exact<{
  input: OauthClientInput;
}>;


export type CreateOauthClientMutation = { createOauthClient: { __typename: 'OauthClientSecretPayload', clientSecret: string | null, client: (
      { __typename: 'ManagedOauthClient', clientId: string, name: string | null }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null } | null };

export type UpdateOauthClientMutationVariables = Exact<{
  clientId: string;
  input: OauthClientUpdateInput;
}>;


export type UpdateOauthClientMutation = { updateOauthClient: { __typename: 'OauthClientPayload', client: (
      { __typename: 'ManagedOauthClient' }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null } | null };

export type RotateClientSecretMutationVariables = Exact<{
  clientId: string;
}>;


export type RotateClientSecretMutation = { rotateClientSecret: { __typename: 'OauthClientSecretPayload', clientSecret: string | null, client: (
      { __typename: 'ManagedOauthClient' }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null } | null };

export type SetOauthClientDisabledMutationVariables = Exact<{
  clientId: string;
  disabled: boolean;
}>;


export type SetOauthClientDisabledMutation = { setOauthClientDisabled: { __typename: 'SetOauthClientDisabledPayload', result: (
      { __typename: 'ManagedOauthClient' }
      & { ' $fragmentRefs'?: { 'OauthClientRowFragment': OauthClientRowFragment } }
    ) | null } | null };

export type DeleteOauthClientMutationVariables = Exact<{
  clientId: string;
}>;


export type DeleteOauthClientMutation = { deleteOauthClient: { __typename: 'DeleteOauthClientPayload', result: boolean | null } | null };

export type AuthSettingsRowFragment = { __typename: 'AuthSetting', passwordSignInEnabled: boolean | null, passwordSignInBlockers: Array<PasswordSignInBlocker | null> | null, secondFactorRequired: boolean | null, canRequireSecondFactor: boolean | null, passkeySignInEnabled: boolean | null } & { ' $fragmentName'?: 'AuthSettingsRowFragment' };

export type AdminAuthSettingsQueryVariables = Exact<{ [key: string]: never; }>;


export type AdminAuthSettingsQuery = { currentAuthSettings: (
    { __typename: 'AuthSetting' }
    & { ' $fragmentRefs'?: { 'AuthSettingsRowFragment': AuthSettingsRowFragment } }
  ) | null };

export type UpdateAuthSettingsMutationVariables = Exact<{
  passwordSignIn?: boolean | null | undefined;
  secondFactor?: boolean | null | undefined;
  passkeySignIn?: boolean | null | undefined;
}>;


export type UpdateAuthSettingsMutation = { updateAuthSettings: { __typename: 'UpdateAuthSettingsPayload', result: (
      { __typename: 'AuthSetting' }
      & { ' $fragmentRefs'?: { 'AuthSettingsRowFragment': AuthSettingsRowFragment } }
    ) | null } | null };

type AuditEventRow_AuditAssetEvent_Fragment = { __typename: 'AuditAssetEvent', assetId: string | null, nodeId: string | null, slugPath: string | null, nodeType: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditAssetEvent_Fragment' };

type AuditEventRow_AuditAuthSettingsEvent_Fragment = { __typename: 'AuditAuthSettingsEvent', id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditAuthSettingsEvent_Fragment' };

type AuditEventRow_AuditCollectionItemEvent_Fragment = { __typename: 'AuditCollectionItemEvent', publishId: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditCollectionItemEvent_Fragment' };

type AuditEventRow_AuditIdentityProviderEvent_Fragment = { __typename: 'AuditIdentityProviderEvent', targetProviderId: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditIdentityProviderEvent_Fragment' };

type AuditEventRow_AuditOauthClientEvent_Fragment = { __typename: 'AuditOauthClientEvent', targetClientId: string | null, targetUserId: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditOauthClientEvent_Fragment' };

type AuditEventRow_AuditPageEvent_Fragment = { __typename: 'AuditPageEvent', documentId: string | null, nodeId: string | null, slugPath: string | null, nodeType: string | null, publishId: string | null, variantId: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditPageEvent_Fragment' };

type AuditEventRow_AuditPublishEvent_Fragment = { __typename: 'AuditPublishEvent', publishId: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditPublishEvent_Fragment' };

type AuditEventRow_AuditSymbolEvent_Fragment = { __typename: 'AuditSymbolEvent', documentId: string | null, nodeId: string | null, slugPath: string | null, nodeType: string | null, publishId: string | null, variantId: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditSymbolEvent_Fragment' };

type AuditEventRow_AuditTemplateEvent_Fragment = { __typename: 'AuditTemplateEvent', documentId: string | null, nodeId: string | null, slugPath: string | null, nodeType: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditTemplateEvent_Fragment' };

type AuditEventRow_AuditUserEvent_Fragment = { __typename: 'AuditUserEvent', targetUserId: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditUserEvent_Fragment' };

type AuditEventRow_AuditVariantEvent_Fragment = { __typename: 'AuditVariantEvent', documentId: string | null, variantId: string | null, id: string, rowId: string, occurredAt: string | null, targetKind: AuditTargetKind | null, action: AuditEventAction | null, auditAction: AuditAction | null, targetId: string | null, name: string | null, auditId: string | null, summary: unknown, viaClientId: string | null, actor: { __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null, viaClient: { __typename: 'OauthClientProfile', name: string | null } | null } & { ' $fragmentName'?: 'AuditEventRow_AuditVariantEvent_Fragment' };

export type AuditEventRowFragment =
  | AuditEventRow_AuditAssetEvent_Fragment
  | AuditEventRow_AuditAuthSettingsEvent_Fragment
  | AuditEventRow_AuditCollectionItemEvent_Fragment
  | AuditEventRow_AuditIdentityProviderEvent_Fragment
  | AuditEventRow_AuditOauthClientEvent_Fragment
  | AuditEventRow_AuditPageEvent_Fragment
  | AuditEventRow_AuditPublishEvent_Fragment
  | AuditEventRow_AuditSymbolEvent_Fragment
  | AuditEventRow_AuditTemplateEvent_Fragment
  | AuditEventRow_AuditUserEvent_Fragment
  | AuditEventRow_AuditVariantEvent_Fragment
;

export type AdminAuditEventsQueryVariables = Exact<{
  actorUserId?: string | null | undefined;
  targetKind?: AuditTargetKind | null | undefined;
  action?: AuditEventAction | null | undefined;
  from?: string | null | undefined;
  to?: string | null | undefined;
  sort?: AuditEventSort | null | undefined;
  desc?: boolean | null | undefined;
  first?: number | null | undefined;
  after?: string | null | undefined;
}>;


export type AdminAuditEventsQuery = { auditEvents: { __typename: 'AuditEventConnection', nodes: Array<
      | (
        { __typename: 'AuditAssetEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditAssetEvent_Fragment': AuditEventRow_AuditAssetEvent_Fragment } }
      )
      | (
        { __typename: 'AuditAuthSettingsEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditAuthSettingsEvent_Fragment': AuditEventRow_AuditAuthSettingsEvent_Fragment } }
      )
      | (
        { __typename: 'AuditCollectionItemEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditCollectionItemEvent_Fragment': AuditEventRow_AuditCollectionItemEvent_Fragment } }
      )
      | (
        { __typename: 'AuditIdentityProviderEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditIdentityProviderEvent_Fragment': AuditEventRow_AuditIdentityProviderEvent_Fragment } }
      )
      | (
        { __typename: 'AuditOauthClientEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditOauthClientEvent_Fragment': AuditEventRow_AuditOauthClientEvent_Fragment } }
      )
      | (
        { __typename: 'AuditPageEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditPageEvent_Fragment': AuditEventRow_AuditPageEvent_Fragment } }
      )
      | (
        { __typename: 'AuditPublishEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditPublishEvent_Fragment': AuditEventRow_AuditPublishEvent_Fragment } }
      )
      | (
        { __typename: 'AuditSymbolEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditSymbolEvent_Fragment': AuditEventRow_AuditSymbolEvent_Fragment } }
      )
      | (
        { __typename: 'AuditTemplateEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditTemplateEvent_Fragment': AuditEventRow_AuditTemplateEvent_Fragment } }
      )
      | (
        { __typename: 'AuditUserEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditUserEvent_Fragment': AuditEventRow_AuditUserEvent_Fragment } }
      )
      | (
        { __typename: 'AuditVariantEvent' }
        & { ' $fragmentRefs'?: { 'AuditEventRow_AuditVariantEvent_Fragment': AuditEventRow_AuditVariantEvent_Fragment } }
      )
     | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } | null };

export type AdminAuditEventsCountQueryVariables = Exact<{
  actorUserId?: string | null | undefined;
  targetKind?: AuditTargetKind | null | undefined;
  action?: AuditEventAction | null | undefined;
  from?: string | null | undefined;
  to?: string | null | undefined;
}>;


export type AdminAuditEventsCountQuery = { auditEventsCount: number | null };

export type AdminActorOptionsQueryVariables = Exact<{
  query?: string | null | undefined;
  first?: number | null | undefined;
}>;


export type AdminActorOptionsQuery = { searchActors: { __typename: 'UserProfileConnection', nodes: Array<{ __typename: 'UserProfile', rowId: string | null, name: string | null, kind: ActorKind } | null> } | null };

export type AuditPublishChangeOptionFragment = { __typename: 'AuditPublishChange', rowId: string, operation: PublishOpKind, label: string | null, variantId: string | null, variantName: string | null, itemId: string | null, collectionName: string | null } & { ' $fragmentName'?: 'AuditPublishChangeOptionFragment' };

export type AuditPublishDetailQueryVariables = Exact<{
  auditId: string;
  focusId?: string | null | undefined;
}>;


export type AuditPublishDetailQuery = { auditPublishDetail: { __typename: 'AuditPublishDetail', rowId: string, comment: string | null, opCount: number, appliedCount: number, failedCount: number, skippedCount: number, affectedDocs: Array<string | null>, contributorProfiles: { __typename: 'UserProfileConnection', nodes: Array<{ __typename: 'UserProfile', rowId: string | null, name: string | null, image: string | null, kind: ActorKind } | null> }, treeChangesDetail: { __typename: 'AuditTreeChanges', add: Array<{ __typename: 'AuditTreeChange', targetId: string }>, move: Array<{ __typename: 'AuditTreeChange', targetId: string }>, renameSlug: Array<{ __typename: 'AuditTreeChange', targetId: string, newSlug: string | null }>, updateMetadata: Array<{ __typename: 'AuditTreeChange', targetId: string }>, delete: Array<{ __typename: 'AuditTreeChange', targetId: string }> } | null, focused: { __typename: 'AuditPublishChangeConnection', nodes: Array<(
        { __typename: 'AuditPublishChange' }
        & { ' $fragmentRefs'?: { 'AuditPublishChangeOptionFragment': AuditPublishChangeOptionFragment } }
      ) | null> }, changes: { __typename: 'AuditPublishChangeConnection', totalCount: number, nodes: Array<(
        { __typename: 'AuditPublishChange' }
        & { ' $fragmentRefs'?: { 'AuditPublishChangeOptionFragment': AuditPublishChangeOptionFragment } }
      ) | null> } } | null };

export type AuditPublishChangeOptionsQueryVariables = Exact<{
  auditId: string;
  search?: string | null | undefined;
  first: number;
}>;


export type AuditPublishChangeOptionsQuery = { auditPublishDetail: { __typename: 'AuditPublishDetail', rowId: string, changes: { __typename: 'AuditPublishChangeConnection', nodes: Array<(
        { __typename: 'AuditPublishChange' }
        & { ' $fragmentRefs'?: { 'AuditPublishChangeOptionFragment': AuditPublishChangeOptionFragment } }
      ) | null> } } | null };

export type AuditPublishChangeDiffQueryVariables = Exact<{
  rowId: string;
}>;


export type AuditPublishChangeDiffQuery = { auditPublishChange: { __typename: 'AuditPublishChange', rowId: string, beforeDocumentHistory: { __typename: 'DocumentPublishHistory', rowId: string, content: unknown, metadata: unknown } | null, afterDocumentHistory: { __typename: 'DocumentPublishHistory', rowId: string, content: unknown, metadata: unknown } | null, beforeItemHistory: { __typename: 'CollectionItemHistory', rowId: string, data: unknown } | null, afterItemHistory: { __typename: 'CollectionItemHistory', rowId: string, data: unknown } | null } | null };

export type PublicLoginOptionsQueryVariables = Exact<{ [key: string]: never; }>;


export type PublicLoginOptionsQuery = { loginOptions: { __typename: 'LoginOption', passwordSignInEnabled: boolean | null, passkeySignInEnabled: boolean | null } | null, publicIdentityProviders: { __typename: 'PublicIdentityProviderConnection', nodes: Array<{ __typename: 'PublicIdentityProvider', providerId: string | null, displayName: string | null } | null> } | null };

export type AuthorizedAppsQueryVariables = Exact<{ [key: string]: never; }>;


export type AuthorizedAppsQuery = { authorizedApps: { __typename: 'AuthorizedAppConnection', nodes: Array<{ __typename: 'AuthorizedApp', clientId: string, name: string | null, scopes: Array<string | null> | null, grantedAt: string | null, lastUsedAt: string | null } | null> } | null };

export type RevokeAppAccessMutationVariables = Exact<{
  clientId: string;
}>;


export type RevokeAppAccessMutation = { revokeAppAccess: { __typename: 'RevokeAppAccessPayload', result: boolean | null } | null };

export type AvatarUploadConfigQueryVariables = Exact<{ [key: string]: never; }>;


export type AvatarUploadConfigQuery = { avatarUploadConfig: { __typename: 'AvatarUploadConfig', enabled: boolean, maxBytes: string, acceptedTypes: Array<string> } };

export type CreateAvatarUploadMutationVariables = Exact<{
  input: CreateAvatarUploadInput;
}>;


export type CreateAvatarUploadMutation = { createAvatarUpload: { __typename: 'CreateAvatarUploadPayload', userAssetId: string, method: string, url: string, headers: unknown } | null };

export type FinalizeAvatarUploadMutationVariables = Exact<{
  userAssetId: string;
}>;


export type FinalizeAvatarUploadMutation = { finalizeAvatarUpload: { __typename: 'FinalizeAvatarUploadPayload', image: string } | null };

export type RemoveAvatarMutationVariables = Exact<{ [key: string]: never; }>;


export type RemoveAvatarMutation = { removeAvatar: { __typename: 'RemoveAvatarPayload', result: boolean | null } | null };

type AssetTreeRow_AssetFolder_Fragment = { __typename: 'AssetFolder', rowId: string, parentId: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: AssetTreeNodeType } & { ' $fragmentName'?: 'AssetTreeRow_AssetFolder_Fragment' };

type AssetTreeRow_AssetNode_Fragment = { __typename: 'AssetNode', assetId: string | null, rowId: string, parentId: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: AssetTreeNodeType } & { ' $fragmentName'?: 'AssetTreeRow_AssetNode_Fragment' };

export type AssetTreeRowFragment =
  | AssetTreeRow_AssetFolder_Fragment
  | AssetTreeRow_AssetNode_Fragment
;

export type FetchAssetFolderSubtreeQueryVariables = Exact<{
  rootId?: string | null | undefined;
}>;


export type FetchAssetFolderSubtreeQuery = { subtree: { __typename: 'AssetTreeConnection', nodes: Array<
      | (
        { __typename: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null> } | null };

export type AddAssetNodeMutationVariables = Exact<{
  parentId?: string | null | undefined;
  slug?: string | null | undefined;
  orderIndex?: string | null | undefined;
  name?: string | null | undefined;
  assetId?: string | null | undefined;
  nodeType?: AssetTreeNodeType | null | undefined;
}>;


export type AddAssetNodeMutation = { created: { __typename: 'AddAssetNodePayload', result:
      | (
        { __typename: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

export type AddAssetFolderMutationVariables = Exact<{
  parentId?: string | null | undefined;
  name?: string | null | undefined;
}>;


export type AddAssetFolderMutation = { created: { __typename: 'AddAssetNodePayload', result:
      | (
        { __typename: 'AssetFolder', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename: 'AssetNode', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

export type MoveAssetNodeMutationVariables = Exact<{
  nodeId?: string | null | undefined;
  newParentId?: string | null | undefined;
  newOrderIndex?: string | null | undefined;
}>;


export type MoveAssetNodeMutation = { moveAssetNode: { __typename: 'MoveAssetNodePayload', result:
      | (
        { __typename: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

export type ReorderAssetNodeMutationVariables = Exact<{
  nodeId: string;
  newOrderIndex: string;
}>;


export type ReorderAssetNodeMutation = { reorderAssetNode: { __typename: 'ReorderAssetNodePayload', result:
      | { __typename: 'AssetFolder', rowId: string, orderIndex: string, sortPath: string }
      | { __typename: 'AssetNode', rowId: string, orderIndex: string, sortPath: string }
     | null } | null };

export type DeleteAssetNodeMutationVariables = Exact<{
  nodeId: string;
}>;


export type DeleteAssetNodeMutation = { deleteAssetNode: { __typename: 'DeleteAssetNodePayload', result: string | null } | null };

export type RenameAssetNodeMutationVariables = Exact<{
  rowId: string;
  name: string;
}>;


export type RenameAssetNodeMutation = { renameAssetNodeName: { __typename: 'RenameAssetNodeNamePayload', result:
      | (
        { __typename: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

export type AssetTreeChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type AssetTreeChangedSubscription = { assetTreeChanged: { __typename: 'AssetTreeChangedPayload', event: string, id: string | null, row:
      | (
        { __typename: 'AssetFolder' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetFolder_Fragment': AssetTreeRow_AssetFolder_Fragment } }
      )
      | (
        { __typename: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetTreeRow_AssetNode_Fragment': AssetTreeRow_AssetNode_Fragment } }
      )
     | null } | null };

type AssetGalleryAsset_FileAsset_Fragment = { __typename: 'FileAsset', rowId: string, state: AssetState, classificationStatus: AssetClassificationStatus, category: AssetCategory, contentType: string, originalFilename: string, sizeBytes: string | null, altText: string | null, tags: Array<string | null>, caption: string | null, watermark: boolean, watermarkPosition: AssetAnchor | null, customMetadata: unknown, revision: number, createdAt: string, updatedAt: string, thumbnailUrl: string | null, previewUrl: string | null, downloadUrl: string | null, exif: { __typename: 'AssetExif', camera: string | null, lens: string | null, aperture: string | null, exposure: string | null, iso: string | null, focalLength: string | null, capturedAt: string | null } | null } & { ' $fragmentName'?: 'AssetGalleryAsset_FileAsset_Fragment' };

type AssetGalleryAsset_ImageAsset_Fragment = { __typename: 'ImageAsset', width: number | null, height: number | null, thumbhash: string | null, rowId: string, state: AssetState, classificationStatus: AssetClassificationStatus, category: AssetCategory, contentType: string, originalFilename: string, sizeBytes: string | null, altText: string | null, tags: Array<string | null>, caption: string | null, watermark: boolean, watermarkPosition: AssetAnchor | null, customMetadata: unknown, revision: number, createdAt: string, updatedAt: string, thumbnailUrl: string | null, previewUrl: string | null, downloadUrl: string | null, exif: { __typename: 'AssetExif', camera: string | null, lens: string | null, aperture: string | null, exposure: string | null, iso: string | null, focalLength: string | null, capturedAt: string | null } | null } & { ' $fragmentName'?: 'AssetGalleryAsset_ImageAsset_Fragment' };

type AssetGalleryAsset_VideoAsset_Fragment = { __typename: 'VideoAsset', width: number | null, height: number | null, durationSeconds: number | null, rowId: string, state: AssetState, classificationStatus: AssetClassificationStatus, category: AssetCategory, contentType: string, originalFilename: string, sizeBytes: string | null, altText: string | null, tags: Array<string | null>, caption: string | null, watermark: boolean, watermarkPosition: AssetAnchor | null, customMetadata: unknown, revision: number, createdAt: string, updatedAt: string, thumbnailUrl: string | null, previewUrl: string | null, downloadUrl: string | null, exif: { __typename: 'AssetExif', camera: string | null, lens: string | null, aperture: string | null, exposure: string | null, iso: string | null, focalLength: string | null, capturedAt: string | null } | null } & { ' $fragmentName'?: 'AssetGalleryAsset_VideoAsset_Fragment' };

export type AssetGalleryAssetFragment =
  | AssetGalleryAsset_FileAsset_Fragment
  | AssetGalleryAsset_ImageAsset_Fragment
  | AssetGalleryAsset_VideoAsset_Fragment
;

export type AssetGalleryItemFragment = { __typename: 'AssetNode', rowId: string, parentId: string | null, slug: string, name: string, orderIndex: string, asset:
    | (
      { __typename: 'FileAsset' }
      & { ' $fragmentRefs'?: { 'AssetGalleryAsset_FileAsset_Fragment': AssetGalleryAsset_FileAsset_Fragment } }
    )
    | (
      { __typename: 'ImageAsset' }
      & { ' $fragmentRefs'?: { 'AssetGalleryAsset_ImageAsset_Fragment': AssetGalleryAsset_ImageAsset_Fragment } }
    )
    | (
      { __typename: 'VideoAsset' }
      & { ' $fragmentRefs'?: { 'AssetGalleryAsset_VideoAsset_Fragment': AssetGalleryAsset_VideoAsset_Fragment } }
    )
   | null } & { ' $fragmentName'?: 'AssetGalleryItemFragment' };

export type LiveAssetIdsQueryVariables = Exact<{
  ids: Array<string> | string;
}>;


export type LiveAssetIdsQuery = { assetPreviews: Array<
    | { __typename: 'FileAsset', rowId: string }
    | { __typename: 'ImageAsset', rowId: string }
    | { __typename: 'VideoAsset', rowId: string }
  > };

export type AssetVersionRowFragment = { __typename: 'AssetVersion', rowId: string, version: number, originalFilename: string, uploadedAt: string, replacedAt: string | null, thumbnailUrl: string | null, downloadUrl: string | null, uploadedByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null } & { ' $fragmentName'?: 'AssetVersionRowFragment' };

export type AssetVersionsQueryVariables = Exact<{
  id: string;
}>;


export type AssetVersionsQuery = { assets: { __typename: 'AssetConnection', nodes: Array<
      | { __typename: 'FileAsset', rowId: string, versions: { __typename: 'AssetVersionConnection', nodes: Array<(
            { __typename: 'AssetVersion' }
            & { ' $fragmentRefs'?: { 'AssetVersionRowFragment': AssetVersionRowFragment } }
          ) | null> } }
      | { __typename: 'ImageAsset', rowId: string, versions: { __typename: 'AssetVersionConnection', nodes: Array<(
            { __typename: 'AssetVersion' }
            & { ' $fragmentRefs'?: { 'AssetVersionRowFragment': AssetVersionRowFragment } }
          ) | null> } }
      | { __typename: 'VideoAsset', rowId: string, versions: { __typename: 'AssetVersionConnection', nodes: Array<(
            { __typename: 'AssetVersion' }
            & { ' $fragmentRefs'?: { 'AssetVersionRowFragment': AssetVersionRowFragment } }
          ) | null> } }
     | null> } | null };

export type ReloadAssetGalleryAssetQueryVariables = Exact<{
  id: string;
}>;


export type ReloadAssetGalleryAssetQuery = { assets: { __typename: 'AssetConnection', nodes: Array<
      | (
        { __typename: 'FileAsset', replacementUpload:
          | { __typename: 'FileAsset', rowId: string, state: AssetState }
          | { __typename: 'ImageAsset', rowId: string, state: AssetState }
          | { __typename: 'VideoAsset', rowId: string, state: AssetState }
         | null, versions: { __typename: 'AssetVersionConnection', nodes: Array<(
            { __typename: 'AssetVersion' }
            & { ' $fragmentRefs'?: { 'AssetVersionRowFragment': AssetVersionRowFragment } }
          ) | null> } }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_FileAsset_Fragment': AssetGalleryAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', replacementUpload:
          | { __typename: 'FileAsset', rowId: string, state: AssetState }
          | { __typename: 'ImageAsset', rowId: string, state: AssetState }
          | { __typename: 'VideoAsset', rowId: string, state: AssetState }
         | null, versions: { __typename: 'AssetVersionConnection', nodes: Array<(
            { __typename: 'AssetVersion' }
            & { ' $fragmentRefs'?: { 'AssetVersionRowFragment': AssetVersionRowFragment } }
          ) | null> } }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_ImageAsset_Fragment': AssetGalleryAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', replacementUpload:
          | { __typename: 'FileAsset', rowId: string, state: AssetState }
          | { __typename: 'ImageAsset', rowId: string, state: AssetState }
          | { __typename: 'VideoAsset', rowId: string, state: AssetState }
         | null, versions: { __typename: 'AssetVersionConnection', nodes: Array<(
            { __typename: 'AssetVersion' }
            & { ' $fragmentRefs'?: { 'AssetVersionRowFragment': AssetVersionRowFragment } }
          ) | null> } }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_VideoAsset_Fragment': AssetGalleryAsset_VideoAsset_Fragment } }
      )
     | null> } | null };

export type RestoreAssetVersionMutationVariables = Exact<{
  versionId: string;
}>;


export type RestoreAssetVersionMutation = { restoreAssetVersion: { __typename: 'RestoreAssetVersionPayload', result:
      | (
        { __typename: 'FileAsset', rowId: string, versions: { __typename: 'AssetVersionConnection', nodes: Array<(
            { __typename: 'AssetVersion' }
            & { ' $fragmentRefs'?: { 'AssetVersionRowFragment': AssetVersionRowFragment } }
          ) | null> } }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_FileAsset_Fragment': AssetGalleryAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', rowId: string, versions: { __typename: 'AssetVersionConnection', nodes: Array<(
            { __typename: 'AssetVersion' }
            & { ' $fragmentRefs'?: { 'AssetVersionRowFragment': AssetVersionRowFragment } }
          ) | null> } }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_ImageAsset_Fragment': AssetGalleryAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', rowId: string, versions: { __typename: 'AssetVersionConnection', nodes: Array<(
            { __typename: 'AssetVersion' }
            & { ' $fragmentRefs'?: { 'AssetVersionRowFragment': AssetVersionRowFragment } }
          ) | null> } }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_VideoAsset_Fragment': AssetGalleryAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type AssetFolderNodesQueryVariables = Exact<{
  folderId?: string | null | undefined;
  sort?: AssetGallerySort | null | undefined;
  desc?: boolean | null | undefined;
  category?: Array<AssetCategory | null | undefined> | AssetCategory | null | undefined;
  first?: number | null | undefined;
  after?: string | null | undefined;
}>;


export type AssetFolderNodesQuery = { assetFolderNodes: { __typename: 'AssetTreeConnection', totalCount: number, nodes: Array<
      | { __typename: 'AssetFolder' }
      | (
        { __typename: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetGalleryItemFragment': AssetGalleryItemFragment } }
      )
     | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } | null };

export type AssetSearchNodesQueryVariables = Exact<{
  search?: string | null | undefined;
  sort?: AssetGallerySort | null | undefined;
  desc?: boolean | null | undefined;
  category?: Array<AssetCategory | null | undefined> | AssetCategory | null | undefined;
  first?: number | null | undefined;
  after?: string | null | undefined;
}>;


export type AssetSearchNodesQuery = { assetSearchNodes: { __typename: 'AssetTreeConnection', totalCount: number, nodes: Array<
      | { __typename: 'AssetFolder' }
      | (
        { __typename: 'AssetNode' }
        & { ' $fragmentRefs'?: { 'AssetGalleryItemFragment': AssetGalleryItemFragment } }
      )
     | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } | null };

export type UpdateAssetMetadataMutationVariables = Exact<{
  assetId: string;
  altText?: string | null | undefined;
  tags?: Array<string | null | undefined> | string | null | undefined;
  customMetadata?: unknown;
  caption?: string | null | undefined;
  watermark?: boolean | null | undefined;
  watermarkPosition?: AssetAnchor | null | undefined;
  revision?: number | null | undefined;
}>;


export type UpdateAssetMetadataMutation = { updateAssetMetadata: { __typename: 'UpdateAssetMetadataPayload', result:
      | (
        { __typename: 'FileAsset', revision: number }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_FileAsset_Fragment': AssetGalleryAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', revision: number }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_ImageAsset_Fragment': AssetGalleryAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', revision: number }
        & { ' $fragmentRefs'?: { 'AssetGalleryAsset_VideoAsset_Fragment': AssetGalleryAsset_VideoAsset_Fragment } }
      )
     | null } | null };

type AssetUploadAsset_FileAsset_Fragment = { __typename: 'FileAsset', rowId: string, state: AssetState, contentType: string, originalFilename: string } & { ' $fragmentName'?: 'AssetUploadAsset_FileAsset_Fragment' };

type AssetUploadAsset_ImageAsset_Fragment = { __typename: 'ImageAsset', rowId: string, state: AssetState, contentType: string, originalFilename: string } & { ' $fragmentName'?: 'AssetUploadAsset_ImageAsset_Fragment' };

type AssetUploadAsset_VideoAsset_Fragment = { __typename: 'VideoAsset', rowId: string, state: AssetState, contentType: string, originalFilename: string } & { ' $fragmentName'?: 'AssetUploadAsset_VideoAsset_Fragment' };

export type AssetUploadAssetFragment =
  | AssetUploadAsset_FileAsset_Fragment
  | AssetUploadAsset_ImageAsset_Fragment
  | AssetUploadAsset_VideoAsset_Fragment
;

export type AssetUploadConfigQueryVariables = Exact<{ [key: string]: never; }>;


export type AssetUploadConfigQuery = { assetUploadConfig: { __typename: 'AssetUploadConfig', acceptedTypes: Array<{ __typename: 'AcceptedAssetType', mimeType: string, maxBytes: string }> } };

export type AssetUploadPartsQueryVariables = Exact<{
  assetId: string;
  uploadId: string;
}>;


export type AssetUploadPartsQuery = { assetUploadParts: Array<{ __typename: 'AssetUploadPart', partNumber: number, size: string, etag: string }> };

export type CreateAssetUploadMutationVariables = Exact<{
  input: CreateAssetUploadInput;
}>;


export type CreateAssetUploadMutation = { createAssetUpload: { __typename: 'CreateAssetUploadPayload', method: string, url: string, headers: unknown, expiresAt: string, asset:
      | (
        { __typename: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type CreateAssetMultipartUploadMutationVariables = Exact<{
  input: CreateAssetUploadInput;
}>;


export type CreateAssetMultipartUploadMutation = { createAssetMultipartUpload: { __typename: 'CreateAssetMultipartUploadPayload', uploadId: string, key: string, asset:
      | (
        { __typename: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type CreateAssetReplacementUploadMutationVariables = Exact<{
  input: CreateAssetReplacementUploadInput;
}>;


export type CreateAssetReplacementUploadMutation = { createAssetReplacementUpload: { __typename: 'CreateAssetUploadPayload', method: string, url: string, headers: unknown, expiresAt: string, asset:
      | (
        { __typename: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type CreateAssetReplacementMultipartUploadMutationVariables = Exact<{
  input: CreateAssetReplacementUploadInput;
}>;


export type CreateAssetReplacementMultipartUploadMutation = { createAssetReplacementMultipartUpload: { __typename: 'CreateAssetMultipartUploadPayload', uploadId: string, key: string, asset:
      | (
        { __typename: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type AssetPendingReplacementQueryVariables = Exact<{
  assetId: string;
}>;


export type AssetPendingReplacementQuery = { assets: { __typename: 'AssetConnection', nodes: Array<
      | { __typename: 'FileAsset', rowId: string, replacementUpload:
          | { __typename: 'FileAsset', rowId: string, state: AssetState }
          | { __typename: 'ImageAsset', rowId: string, state: AssetState }
          | { __typename: 'VideoAsset', rowId: string, state: AssetState }
         | null }
      | { __typename: 'ImageAsset', rowId: string, replacementUpload:
          | { __typename: 'FileAsset', rowId: string, state: AssetState }
          | { __typename: 'ImageAsset', rowId: string, state: AssetState }
          | { __typename: 'VideoAsset', rowId: string, state: AssetState }
         | null }
      | { __typename: 'VideoAsset', rowId: string, replacementUpload:
          | { __typename: 'FileAsset', rowId: string, state: AssetState }
          | { __typename: 'ImageAsset', rowId: string, state: AssetState }
          | { __typename: 'VideoAsset', rowId: string, state: AssetState }
         | null }
     | null> } | null };

export type AssetReplacementUploadQueryVariables = Exact<{
  uploadId: string;
}>;


export type AssetReplacementUploadQuery = { assets: { __typename: 'AssetConnection', nodes: Array<
      | { __typename: 'FileAsset', rowId: string, state: AssetState, errorReason: AssetErrorReason | null }
      | { __typename: 'ImageAsset', rowId: string, state: AssetState, errorReason: AssetErrorReason | null }
      | { __typename: 'VideoAsset', rowId: string, state: AssetState, errorReason: AssetErrorReason | null }
     | null> } | null };

export type SignAssetPartMutationVariables = Exact<{
  assetId: string;
  uploadId: string;
  partNumber: number;
}>;


export type SignAssetPartMutation = { signAssetPart: { __typename: 'SignAssetPartPayload', url: string } | null };

export type CompleteAssetMultipartUploadMutationVariables = Exact<{
  assetId: string;
  uploadId: string;
  parts: Array<AssetUploadPartInput> | AssetUploadPartInput;
}>;


export type CompleteAssetMultipartUploadMutation = { completeAssetMultipartUpload: { __typename: 'CompleteAssetMultipartUploadPayload', asset:
      | (
        { __typename: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type AbortAssetUploadMutationVariables = Exact<{
  assetId: string;
}>;


export type AbortAssetUploadMutation = { abortAssetUpload: { __typename: 'AbortAssetUploadPayload', asset:
      | (
        { __typename: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type FinalizeAssetUploadMutationVariables = Exact<{
  assetId: string;
}>;


export type FinalizeAssetUploadMutation = { finalizeAssetUpload: { __typename: 'FinalizeAssetUploadPayload', asset:
      | (
        { __typename: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type RetryAssetProcessingMutationVariables = Exact<{
  assetId: string;
}>;


export type RetryAssetProcessingMutation = { retryAssetProcessing: { __typename: 'RetryAssetProcessingPayload', asset:
      | (
        { __typename: 'FileAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_FileAsset_Fragment': AssetUploadAsset_FileAsset_Fragment } }
      )
      | (
        { __typename: 'ImageAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_ImageAsset_Fragment': AssetUploadAsset_ImageAsset_Fragment } }
      )
      | (
        { __typename: 'VideoAsset', rowId: string }
        & { ' $fragmentRefs'?: { 'AssetUploadAsset_VideoAsset_Fragment': AssetUploadAsset_VideoAsset_Fragment } }
      )
     | null } | null };

export type AssetChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type AssetChangedSubscription = { assetChanged: { __typename: 'AssetChangedPayload', event: string, id: string | null, asset:
      | { __typename: 'FileAsset', rowId: string, state: AssetState, errorReason: AssetErrorReason | null, classificationStatus: AssetClassificationStatus, replacesAssetId: string | null }
      | { __typename: 'ImageAsset', rowId: string, state: AssetState, errorReason: AssetErrorReason | null, classificationStatus: AssetClassificationStatus, replacesAssetId: string | null }
      | { __typename: 'VideoAsset', rowId: string, state: AssetState, errorReason: AssetErrorReason | null, classificationStatus: AssetClassificationStatus, replacesAssetId: string | null }
     | null } | null };

export type CacheChangesSinceQueryVariables = Exact<{
  since: string;
}>;


export type CacheChangesSinceQuery = { cacheChangesSinceList: Array<{ __typename: 'CacheChange', topic: string, event: string, subjectId: string | null, itemIds: Array<string | null> | null, variant: { __typename: 'DocumentVariant', rowId: string, affectedSlugPaths: Array<string | null> | null, affectedSymbolId: string | null } | null, collection: { __typename: 'Collection', rowId: string, name: string } | null } | null> | null };

export type CollectionItemQueryVariables = Exact<{
  rowId: string;
}>;


export type CollectionItemQuery = { collectionItem: (
    { __typename: 'CollectionItem', draftData: unknown, deletedAt: string | null }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
  ) | null };

export type CollectionCountsQueryVariables = Exact<{ [key: string]: never; }>;


export type CollectionCountsQuery = { collections: { __typename: 'CollectionConnection', nodes: Array<{ __typename: 'Collection', rowId: string, name: string, itemCount: number | null } | null> } | null };

export type CollectionTreeNodesQueryVariables = Exact<{
  collection: string;
  first: number;
  after?: string | null | undefined;
}>;


export type CollectionTreeNodesQuery = { collectionItemsList: Array<{ __typename: 'CollectionItem', rowId: string, draftTitle: string | null, status: DocumentStatus | null, treePath: Array<string | null> | null } | null> | null };

export type CollectionGridItemsQueryVariables = Exact<{
  collection: string;
  withReferences: boolean;
  sort?: string | null | undefined;
  desc?: boolean | null | undefined;
  search?: string | null | undefined;
  after?: string | null | undefined;
  first?: number | null | undefined;
}>;


export type CollectionGridItemsQuery = { collectionItemsList: Array<(
    { __typename: 'CollectionItem', draftData: unknown, treePath: Array<string | null> | null, pendingOperation: PublishOpKind | null, references?: { __typename: 'ContentRefConnection', nodes: Array<
        | { __typename: 'AssetReference', rowId: string }
        | { __typename: 'DocumentLinkReference', rowId: string, document: (
            { __typename: 'Document' }
            & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
          ) | null }
        | { __typename: 'ItemReference', rowId: string, item: { __typename: 'CollectionItem', rowId: string, draftTitle: string | null, deletedAt: string | null } | null }
        | { __typename: 'SymbolReference', rowId: string }
       | null> } }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
  ) | null> | null };

export type DeletedCollectionItemsQueryVariables = Exact<{
  collection: string;
  first: number;
  after?: string | null | undefined;
}>;


export type DeletedCollectionItemsQuery = { deletedCollectionItems: { __typename: 'CollectionItemConnection', totalCount: number, nodes: Array<(
      { __typename: 'CollectionItem', draftData: unknown, deletedAt: string | null, deletedByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
    ) | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } | null };

export type PurgeCollectionItemMutationVariables = Exact<{
  id: string;
  revision: number;
}>;


export type PurgeCollectionItemMutation = { purgeCollectionItem: { __typename: 'PurgeCollectionItemPayload', result: { __typename: 'CollectionItem', rowId: string } | null } | null };

export type EmptyCollectionTrashMutationVariables = Exact<{
  collection: string;
}>;


export type EmptyCollectionTrashMutation = { emptyCollectionTrash: { __typename: 'EmptyCollectionTrashPayload', result: number | null } | null };

export type CollectionItemCountQueryVariables = Exact<{
  name: string;
}>;


export type CollectionItemCountQuery = { collectionByName: { __typename: 'Collection', rowId: string, itemCount: number | null } | null };

export type ItemReferenceOptionsQueryVariables = Exact<{
  collection: string;
  search?: string | null | undefined;
  filter?: unknown;
  first?: number | null | undefined;
  tree?: boolean;
}>;


export type ItemReferenceOptionsQuery = { collectionItemsList: Array<{ __typename: 'CollectionItem', rowId: string, status: DocumentStatus | null, draftTitle: string | null, ancestorsList?: Array<{ __typename: 'CollectionItem', rowId: string, draftTitle: string | null } | null> | null } | null> | null };

export type CollectionItemHistoryRowFragment = { __typename: 'CollectionItemHistory', rowId: string, action: PublishHistoryAction, createdAt: string, publishedByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null, createdByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null } & { ' $fragmentName'?: 'CollectionItemHistoryRowFragment' };

export type CollectionItemHistoryQueryVariables = Exact<{
  itemId: string;
  first: number;
  after?: string | null | undefined;
}>;


export type CollectionItemHistoryQuery = { collectionItem: { __typename: 'CollectionItem', rowId: string, histories: { __typename: 'CollectionItemHistoryConnection', totalCount: number, nodes: Array<(
        { __typename: 'CollectionItemHistory' }
        & { ' $fragmentRefs'?: { 'CollectionItemHistoryRowFragment': CollectionItemHistoryRowFragment } }
      ) | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } } | null };

export type CollectionItemHistoryDiffQueryVariables = Exact<{
  historyId: string;
}>;


export type CollectionItemHistoryDiffQuery = { collectionItemHistory: { __typename: 'CollectionItemHistory', rowId: string, createdAt: string, data: unknown, previous: { __typename: 'CollectionItemHistory', rowId: string, createdAt: string, data: unknown } | null } | null };

export type CollectionItemHistoryDataQueryVariables = Exact<{
  historyId: string;
}>;


export type CollectionItemHistoryDataQuery = { collectionItemHistory: { __typename: 'CollectionItemHistory', rowId: string, data: unknown } | null };

type DocumentTreeRow_DocumentFolder_Fragment = { __typename: 'DocumentFolder', rowId: string, parentId: string | null, slug: string | null, orderIndex: string, sortPath: string, name: string, nodeType: DocumentTreeNodeType, icon: string | null } & { ' $fragmentName'?: 'DocumentTreeRow_DocumentFolder_Fragment' };

type DocumentTreeRow_PageNode_Fragment = { __typename: 'PageNode', slugPath: string | null, type: string | null, documentId: string | null, rowId: string, parentId: string | null, slug: string | null, orderIndex: string, sortPath: string, name: string, nodeType: DocumentTreeNodeType, icon: string | null } & { ' $fragmentName'?: 'DocumentTreeRow_PageNode_Fragment' };

export type DocumentTreeRowFragment =
  | DocumentTreeRow_DocumentFolder_Fragment
  | DocumentTreeRow_PageNode_Fragment
;

type WorkspaceBreadcrumbDocument_DocumentFolder_Fragment = { __typename: 'DocumentFolder', rowId: string, slug: string | null, name: string, nodeType: DocumentTreeNodeType } & { ' $fragmentName'?: 'WorkspaceBreadcrumbDocument_DocumentFolder_Fragment' };

type WorkspaceBreadcrumbDocument_PageNode_Fragment = { __typename: 'PageNode', type: string | null, documentId: string | null, rowId: string, slug: string | null, name: string, nodeType: DocumentTreeNodeType } & { ' $fragmentName'?: 'WorkspaceBreadcrumbDocument_PageNode_Fragment' };

export type WorkspaceBreadcrumbDocumentFragment =
  | WorkspaceBreadcrumbDocument_DocumentFolder_Fragment
  | WorkspaceBreadcrumbDocument_PageNode_Fragment
;

export type FetchDocumentTreeNodeQueryVariables = Exact<{
  rowId: string;
}>;


export type FetchDocumentTreeNodeQuery = { documentTrees: { __typename: 'DocumentTreeConnection', nodes: Array<
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment;'WorkspaceBreadcrumbDocument_DocumentFolder_Fragment': WorkspaceBreadcrumbDocument_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode', defaultVariant: { __typename: 'DocumentVariant', rowId: string } | null }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment;'WorkspaceBreadcrumbDocument_PageNode_Fragment': WorkspaceBreadcrumbDocument_PageNode_Fragment } }
      )
     | null> } | null };

export type FetchSubtreeQueryVariables = Exact<{
  rootId?: string | null | undefined;
}>;


export type FetchSubtreeQuery = { subtree: { __typename: 'DocumentTreeConnection', nodes: Array<
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null> } | null };

export type AddTreeNodeMutationVariables = Exact<{
  parentId?: string | null | undefined;
  slug: string;
  name?: string | null | undefined;
  type?: string | null | undefined;
  documentId?: string | null | undefined;
  nodeType?: DocumentTreeNodeType | null | undefined;
}>;


export type AddTreeNodeMutation = { created: { __typename: 'AddTreeNodePayload', result:
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type MoveTreeNodeMutationVariables = Exact<{
  nodeId: string;
  newParentId?: string | null | undefined;
  newOrderIndex?: string | null | undefined;
}>;


export type MoveTreeNodeMutation = { moveTreeNode: { __typename: 'MoveTreeNodePayload', result:
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type ReorderTreeNodeMutationVariables = Exact<{
  nodeId: string;
  newOrderIndex: string;
}>;


export type ReorderTreeNodeMutation = { reorderTreeNode: { __typename: 'ReorderTreeNodePayload', result:
      | { __typename: 'DocumentFolder', rowId: string, orderIndex: string, sortPath: string }
      | { __typename: 'PageNode', rowId: string, orderIndex: string, sortPath: string }
     | null } | null };

export type DeleteTreeNodeMutationVariables = Exact<{
  nodeId: string;
}>;


export type DeleteTreeNodeMutation = { deleteTreeNode: { __typename: 'DeleteTreeNodePayload', result: string | null } | null };

export type CreatePageMutationVariables = Exact<{
  input: CreatePageInput;
}>;


export type CreatePageMutation = { created: { __typename: 'CreatePagePayload', id: string, documentId: string, result:
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type RenameTreeNodeMutationVariables = Exact<{
  rowId: string;
  name: string;
}>;


export type RenameTreeNodeMutation = { renameTreeNodeName: { __typename: 'RenameTreeNodeNamePayload', result:
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type AddFolderMutationVariables = Exact<{
  parentId?: string | null | undefined;
  name?: string | null | undefined;
}>;


export type AddFolderMutation = { created: { __typename: 'AddTreeNodePayload', result:
      | (
        { __typename: 'DocumentFolder', rowId: string }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode', rowId: string }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type DocumentTreeChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type DocumentTreeChangedSubscription = { documentTreeChanged: { __typename: 'DocumentTreeChangedPayload', event: string, id: string | null, row:
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type UpdateTreeNodeMutationVariables = Exact<{
  rowId: string;
  name: string;
  slug?: string | null | undefined;
  icon?: string | null | undefined;
}>;


export type UpdateTreeNodeMutation = { updateTreeNode: { __typename: 'UpdateTreeNodePayload', result:
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type DuplicateTreeNodeMutationVariables = Exact<{
  rowId: string;
  orderIndex: string;
}>;


export type DuplicateTreeNodeMutation = { duplicateTreeNode: { __typename: 'DuplicateTreeNodePayload', result:
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type DocumentVariantFragment = { __typename: 'DocumentVariant', rowId: string, documentId: string, displayName: string, startAt: string | null, endAt: string | null, orderIndex: string, status: DocumentStatus } & { ' $fragmentName'?: 'DocumentVariantFragment' };

export type FetchDocumentVariantsQueryVariables = Exact<{
  documentId: string;
}>;


export type FetchDocumentVariantsQuery = { documentVariants: { __typename: 'DocumentVariantConnection', nodes: Array<(
      { __typename: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'DocumentVariantFragment': DocumentVariantFragment } }
    ) | null> } | null };

export type CreateDocumentVariantMutationVariables = Exact<{
  documentId: string;
  displayName: string;
  variantId?: string | null | undefined;
  startAt?: string | null | undefined;
  endAt?: string | null | undefined;
  orderIndex?: string | null | undefined;
}>;


export type CreateDocumentVariantMutation = { createDocumentVariant: { __typename: 'CreateDocumentVariantPayload', result: (
      { __typename: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'DocumentVariantFragment': DocumentVariantFragment } }
    ) | null } | null };

export type UpdateDocumentVariantSettingsMutationVariables = Exact<{
  variantId: string;
  displayName?: string | null | undefined;
  startAt?: string | null | undefined;
  endAt?: string | null | undefined;
  clearStart?: boolean | null | undefined;
  clearEnd?: boolean | null | undefined;
  orderIndex?: string | null | undefined;
}>;


export type UpdateDocumentVariantSettingsMutation = { updateDocumentVariantSettings: { __typename: 'UpdateDocumentVariantSettingsPayload', result: (
      { __typename: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'DocumentVariantFragment': DocumentVariantFragment } }
    ) | null } | null };

export type DeleteDocumentVariantMutationVariables = Exact<{
  variantId: string;
}>;


export type DeleteDocumentVariantMutation = { deleteDocumentVariant: { __typename: 'DeleteDocumentVariantPayload', clientMutationId: string | null } | null };

export type QueueVariantUnpublishMutationVariables = Exact<{
  variantId: string;
}>;


export type QueueVariantUnpublishMutation = { queueVariantUnpublish: { __typename: 'QueueVariantUnpublishPayload', result:
      | { __typename: 'PublishOperationAdd', rowId: string }
      | { __typename: 'PublishOperationDelete', rowId: string }
      | { __typename: 'PublishOperationMove', rowId: string }
      | { __typename: 'PublishOperationPublishContent', rowId: string }
      | { __typename: 'PublishOperationRenameSlug', rowId: string }
      | { __typename: 'PublishOperationUnpublish', rowId: string }
      | { __typename: 'PublishOperationUpdateMetadata', rowId: string }
     | null } | null };

export type QueueVariantPublishContentMutationVariables = Exact<{
  variantId: string;
}>;


export type QueueVariantPublishContentMutation = { queueVariantPublishContent: { __typename: 'QueueVariantPublishContentPayload', result:
      | { __typename: 'PublishOperationAdd', rowId: string }
      | { __typename: 'PublishOperationDelete', rowId: string }
      | { __typename: 'PublishOperationMove', rowId: string }
      | { __typename: 'PublishOperationPublishContent', rowId: string }
      | { __typename: 'PublishOperationRenameSlug', rowId: string }
      | { __typename: 'PublishOperationUnpublish', rowId: string }
      | { __typename: 'PublishOperationUpdateMetadata', rowId: string }
     | null } | null };

export type DocumentVariantChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type DocumentVariantChangedSubscription = { documentVariantChanged: { __typename: 'DocumentVariantChangedPayload', event: string, id: string | null, variant: { __typename: 'DocumentVariant', rowId: string, affectedSlugPaths: Array<string | null> | null, affectedSymbolId: string | null } | null } | null };

export type DocumentMetaChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type DocumentMetaChangedSubscription = { documentMetaChanged: { __typename: 'DocumentMetaChangedPayload', type: string | null } | null };

export type ContentPublishingAssetsQueryVariables = Exact<{
  assetIds: Array<string> | string;
}>;


export type ContentPublishingAssetsQuery = { variantsPublishingAssets: { __typename: 'DocumentVariantConnection', nodes: Array<{ __typename: 'DocumentVariant', rowId: string, affectedSlugPaths: Array<string | null> | null, affectedSymbolId: string | null } | null> } | null, collectionsPublishingAssets: { __typename: 'CollectionConnection', nodes: Array<{ __typename: 'Collection', name: string } | null> } | null };

export type DocumentVariantChangedForDocumentSubscriptionVariables = Exact<{
  documentId: string;
}>;


export type DocumentVariantChangedForDocumentSubscription = { documentVariantChangedForDocument: { __typename: 'DocumentVariantChangedPayload', event: string, id: string | null, variant: (
      { __typename: 'DocumentVariant' }
      & { ' $fragmentRefs'?: { 'DocumentVariantFragment': DocumentVariantFragment } }
    ) | null } | null };

export type SyncContentIndexSpecMutationVariables = Exact<{
  spec: unknown;
}>;


export type SyncContentIndexSpecMutation = { syncContentIndexSpec: { __typename: 'SyncContentIndexSpecPayload', changed: number } | null };

export type FetchPreviewSnapshotQueryVariables = Exact<{
  documentId: string;
  context?: DocumentVariantContextInput | null | undefined;
  published?: boolean | null | undefined;
  publishedSymbols?: boolean | null | undefined;
}>;


export type FetchPreviewSnapshotQuery = { document: { __typename: 'Document', rowId: string, resolvedDocument: unknown } | null };

type PublishOp_PublishOperationAdd_Fragment = { __typename: 'PublishOperationAdd', rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason: string | null, createdAt: string, addedName: string, addedSlug: string | null, addedNodeType: string, createdByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null, documentSource:
    | { __typename: 'DocumentFolder', name: string, slug: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug: string | null, slugPath: string | null, rowId: string }
   | null, symbolSource:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationAdd_Fragment' };

type PublishOp_PublishOperationDelete_Fragment = { __typename: 'PublishOperationDelete', collectionName: string | null, itemTitle: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason: string | null, createdAt: string, createdByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null, deletedNode: { __typename: 'PublishedTree', rowId: string, nodeType: DocumentTreeNodeType, name: string, slug: string | null, slugPath: string | null, documentId: string | null } | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationDelete_Fragment' };

type PublishOp_PublishOperationMove_Fragment = { __typename: 'PublishOperationMove', newParentId: string | null, newOrderIndex: string, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason: string | null, createdAt: string, createdByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null, documentSource:
    | { __typename: 'DocumentFolder', name: string, slug: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug: string | null, slugPath: string | null, rowId: string }
   | null, symbolSource:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationMove_Fragment' };

type PublishOp_PublishOperationPublishContent_Fragment = { __typename: 'PublishOperationPublishContent', collectionName: string | null, itemTitle: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason: string | null, createdAt: string, createdByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null, documentSource:
    | { __typename: 'DocumentFolder', name: string, slug: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug: string | null, slugPath: string | null, rowId: string }
   | null, symbolSource:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null, variant: { __typename: 'DocumentVariant', rowId: string, displayName: string, startAt: string | null, endAt: string | null } | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationPublishContent_Fragment' };

type PublishOp_PublishOperationRenameSlug_Fragment = { __typename: 'PublishOperationRenameSlug', newSlug: string, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason: string | null, createdAt: string, createdByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null, documentSource:
    | { __typename: 'DocumentFolder', name: string, slug: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug: string | null, slugPath: string | null, rowId: string }
   | null, symbolSource:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationRenameSlug_Fragment' };

type PublishOp_PublishOperationUnpublish_Fragment = { __typename: 'PublishOperationUnpublish', collectionName: string | null, itemTitle: string | null, rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason: string | null, createdAt: string, createdByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null, documentSource:
    | { __typename: 'DocumentFolder', name: string, slug: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug: string | null, slugPath: string | null, rowId: string }
   | null, symbolSource:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null, variant: { __typename: 'DocumentVariant', rowId: string, displayName: string, startAt: string | null, endAt: string | null } | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationUnpublish_Fragment' };

type PublishOp_PublishOperationUpdateMetadata_Fragment = { __typename: 'PublishOperationUpdateMetadata', rowId: string, tree: PublishTreeKind, operation: PublishOpKind, targetId: string, status: PublishOpStatus, errorReason: string | null, createdAt: string, updatedName: string, updatedType: string | null, createdByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null, documentSource:
    | { __typename: 'DocumentFolder', name: string, slug: string | null, rowId: string }
    | { __typename: 'PageNode', name: string, slug: string | null, slugPath: string | null, rowId: string }
   | null, symbolSource:
    | { __typename: 'Symbol', name: string, rowId: string, slug: string, slugPath: string }
    | { __typename: 'SymbolFolder', name: string, rowId: string, slug: string, slugPath: string }
   | null } & { ' $fragmentName'?: 'PublishOp_PublishOperationUpdateMetadata_Fragment' };

export type PublishOpFragment =
  | PublishOp_PublishOperationAdd_Fragment
  | PublishOp_PublishOperationDelete_Fragment
  | PublishOp_PublishOperationMove_Fragment
  | PublishOp_PublishOperationPublishContent_Fragment
  | PublishOp_PublishOperationRenameSlug_Fragment
  | PublishOp_PublishOperationUnpublish_Fragment
  | PublishOp_PublishOperationUpdateMetadata_Fragment
;

export type PublishSummaryFragment = { __typename: 'Publish', rowId: string, status: PublishStatus, comment: string | null, submittedAt: string | null, appliedAt: string | null, errorReason: string | null, createdAt: string } & { ' $fragmentName'?: 'PublishSummaryFragment' };

export type DraftPublishQueryVariables = Exact<{
  first: number;
  after?: string | null | undefined;
}>;


export type DraftPublishQuery = { draftPublish: (
    { __typename: 'Publish', rowId: string, publishOperations: { __typename: 'PublishOperationConnection', totalCount: number, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null }, nodes: Array<
        | (
          { __typename: 'PublishOperationAdd' }
          & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationAdd_Fragment': PublishOp_PublishOperationAdd_Fragment } }
        )
        | (
          { __typename: 'PublishOperationDelete' }
          & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationDelete_Fragment': PublishOp_PublishOperationDelete_Fragment } }
        )
        | (
          { __typename: 'PublishOperationMove' }
          & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationMove_Fragment': PublishOp_PublishOperationMove_Fragment } }
        )
        | (
          { __typename: 'PublishOperationPublishContent' }
          & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationPublishContent_Fragment': PublishOp_PublishOperationPublishContent_Fragment } }
        )
        | (
          { __typename: 'PublishOperationRenameSlug' }
          & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationRenameSlug_Fragment': PublishOp_PublishOperationRenameSlug_Fragment } }
        )
        | (
          { __typename: 'PublishOperationUnpublish' }
          & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationUnpublish_Fragment': PublishOp_PublishOperationUnpublish_Fragment } }
        )
        | (
          { __typename: 'PublishOperationUpdateMetadata' }
          & { ' $fragmentRefs'?: { 'PublishOp_PublishOperationUpdateMetadata_Fragment': PublishOp_PublishOperationUpdateMetadata_Fragment } }
        )
       | null> } }
    & { ' $fragmentRefs'?: { 'PublishSummaryFragment': PublishSummaryFragment } }
  ) | null };

export type PendingVariantOpQueryVariables = Exact<{
  targetId: string;
  operation: PublishOpKind;
}>;


export type PendingVariantOpQuery = { draftPublish: { __typename: 'Publish', rowId: string, publishOperations: { __typename: 'PublishOperationConnection', nodes: Array<
        | { __typename: 'PublishOperationAdd', rowId: string }
        | { __typename: 'PublishOperationDelete', rowId: string }
        | { __typename: 'PublishOperationMove', rowId: string }
        | { __typename: 'PublishOperationPublishContent', rowId: string }
        | { __typename: 'PublishOperationRenameSlug', rowId: string }
        | { __typename: 'PublishOperationUnpublish', rowId: string }
        | { __typename: 'PublishOperationUpdateMetadata', rowId: string }
       | null> } } | null };

export type SubmitPublishUiMutationVariables = Exact<{
  publishId: string;
  opIds?: Array<string> | string | null | undefined;
  excludeOpIds?: Array<string> | string | null | undefined;
  comment?: string | null | undefined;
}>;


export type SubmitPublishUiMutation = { submitPublish: { __typename: 'SubmitPublishPayload', result: (
      { __typename: 'Publish', rowId: string, submittedAt: string | null }
      & { ' $fragmentRefs'?: { 'PublishSummaryFragment': PublishSummaryFragment } }
    ) | null } | null };

export type LatestSubmittedPublishQueryVariables = Exact<{ [key: string]: never; }>;


export type LatestSubmittedPublishQuery = { latestSubmittedPublish: { __typename: 'Publish', rowId: string, status: PublishStatus, errorReason: string | null, submittedAt: string | null } | null };

export type PublishChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type PublishChangedSubscription = { publishChanged: { __typename: 'PublishChangedPayload', event: string, publish: { __typename: 'Publish', rowId: string, status: PublishStatus, errorReason: string | null, submittedAt: string | null } | null } | null };

export type PublishesFinishedSinceQueryVariables = Exact<{
  since: string;
}>;


export type PublishesFinishedSinceQuery = { publishesFinishedSinceList: Array<{ __typename: 'Publish', rowId: string } | null> | null };

export type PublishOperationChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type PublishOperationChangedSubscription = { publishOperationChanged: { __typename: 'PublishOperationChangedPayload', affectsVariantOps: boolean, affectedCollection: string | null } | null };

export type HydratePublishQueryVariables = Exact<{
  publishId: string;
}>;


export type HydratePublishQuery = { publish: { __typename: 'Publish', rowId: string, affectedTargets: { __typename: 'PublishAffectedTarget', slugPaths: Array<string | null> | null, subtreeSlugPaths: Array<string | null> | null, variantIds: Array<string | null> | null, symbolIds: Array<string | null> | null, symbolSlugPaths: Array<string | null> | null, collectionNames: Array<string | null> | null, collectionItemIds: Array<string | null> | null, bulkCollectionNames: Array<string | null> | null, documentsChanged: boolean } | null } | null };

export type UsageDocumentFragment = { __typename: 'Document', rowId: string, location: { __typename: 'DocumentLocation', documentId: string, tree: TreeKind, nodeRowId: string, name: string, slugPath: string | null } | null } & { ' $fragmentName'?: 'UsageDocumentFragment' };

export type UsageItemFragment = { __typename: 'CollectionItem', rowId: string, draftTitle: string | null, collection: { __typename: 'Collection', rowId: string, name: string } | null } & { ' $fragmentName'?: 'UsageItemFragment' };

type UsageReference_AssetReference_Fragment = { __typename: 'AssetReference', rowId: string, kind: ReferenceKind, inDraft: boolean, inPublished: boolean, asset:
    | { __typename: 'FileAsset', rowId: string, originalFilename: string }
    | { __typename: 'ImageAsset', rowId: string, originalFilename: string }
    | { __typename: 'VideoAsset', rowId: string, originalFilename: string }
   | null, variant: { __typename: 'DocumentVariant', rowId: string, displayName: string, status: DocumentStatus, document: (
      { __typename: 'Document' }
      & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
    ) | null } | null, sourceItem: (
    { __typename: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null } & { ' $fragmentName'?: 'UsageReference_AssetReference_Fragment' };

type UsageReference_DocumentLinkReference_Fragment = { __typename: 'DocumentLinkReference', rowId: string, kind: ReferenceKind, inDraft: boolean, inPublished: boolean, document: (
    { __typename: 'Document', deletedName: string | null }
    & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
  ) | null, variant: { __typename: 'DocumentVariant', rowId: string, displayName: string, status: DocumentStatus, document: (
      { __typename: 'Document' }
      & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
    ) | null } | null, sourceItem: (
    { __typename: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null } & { ' $fragmentName'?: 'UsageReference_DocumentLinkReference_Fragment' };

type UsageReference_ItemReference_Fragment = { __typename: 'ItemReference', rowId: string, kind: ReferenceKind, inDraft: boolean, inPublished: boolean, item: (
    { __typename: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null, variant: { __typename: 'DocumentVariant', rowId: string, displayName: string, status: DocumentStatus, document: (
      { __typename: 'Document' }
      & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
    ) | null } | null, sourceItem: (
    { __typename: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null } & { ' $fragmentName'?: 'UsageReference_ItemReference_Fragment' };

type UsageReference_SymbolReference_Fragment = { __typename: 'SymbolReference', rowId: string, kind: ReferenceKind, inDraft: boolean, inPublished: boolean, document: (
    { __typename: 'Document', deletedName: string | null }
    & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
  ) | null, variant: { __typename: 'DocumentVariant', rowId: string, displayName: string, status: DocumentStatus, document: (
      { __typename: 'Document' }
      & { ' $fragmentRefs'?: { 'UsageDocumentFragment': UsageDocumentFragment } }
    ) | null } | null, sourceItem: (
    { __typename: 'CollectionItem' }
    & { ' $fragmentRefs'?: { 'UsageItemFragment': UsageItemFragment } }
  ) | null } & { ' $fragmentName'?: 'UsageReference_SymbolReference_Fragment' };

export type UsageReferenceFragment =
  | UsageReference_AssetReference_Fragment
  | UsageReference_DocumentLinkReference_Fragment
  | UsageReference_ItemReference_Fragment
  | UsageReference_SymbolReference_Fragment
;

export type NodeUsagesQueryVariables = Exact<{
  nodeIds: Array<string> | string;
  danglingOnly: boolean;
  first: number;
  after?: string | null | undefined;
}>;


export type NodeUsagesQuery = { treeNodeUsages: { __typename: 'ContentRefConnection', totalCount: number, nodes: Array<
      | (
        { __typename: 'AssetReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_AssetReference_Fragment': UsageReference_AssetReference_Fragment } }
      )
      | (
        { __typename: 'DocumentLinkReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_DocumentLinkReference_Fragment': UsageReference_DocumentLinkReference_Fragment } }
      )
      | (
        { __typename: 'ItemReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_ItemReference_Fragment': UsageReference_ItemReference_Fragment } }
      )
      | (
        { __typename: 'SymbolReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_SymbolReference_Fragment': UsageReference_SymbolReference_Fragment } }
      )
     | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } | null };

export type ItemUsagesQueryVariables = Exact<{
  itemIds: Array<string | null | undefined> | string;
  first: number;
  after?: string | null | undefined;
}>;


export type ItemUsagesQuery = { collectionItemUsages: { __typename: 'ContentRefConnection', totalCount: number, nodes: Array<
      | (
        { __typename: 'AssetReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_AssetReference_Fragment': UsageReference_AssetReference_Fragment } }
      )
      | (
        { __typename: 'DocumentLinkReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_DocumentLinkReference_Fragment': UsageReference_DocumentLinkReference_Fragment } }
      )
      | (
        { __typename: 'ItemReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_ItemReference_Fragment': UsageReference_ItemReference_Fragment } }
      )
      | (
        { __typename: 'SymbolReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_SymbolReference_Fragment': UsageReference_SymbolReference_Fragment } }
      )
     | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } | null };

export type PublishReferenceWarningsQueryVariables = Exact<{
  publishId: string;
  opIds?: Array<string | null | undefined> | string | null | undefined;
  excludeOpIds?: Array<string | null | undefined> | string | null | undefined;
  first: number;
}>;


export type PublishReferenceWarningsQuery = { publishReferenceWarnings: { __typename: 'ContentRefConnection', nodes: Array<
      | (
        { __typename: 'AssetReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_AssetReference_Fragment': UsageReference_AssetReference_Fragment } }
      )
      | (
        { __typename: 'DocumentLinkReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_DocumentLinkReference_Fragment': UsageReference_DocumentLinkReference_Fragment } }
      )
      | (
        { __typename: 'ItemReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_ItemReference_Fragment': UsageReference_ItemReference_Fragment } }
      )
      | (
        { __typename: 'SymbolReference' }
        & { ' $fragmentRefs'?: { 'UsageReference_SymbolReference_Fragment': UsageReference_SymbolReference_Fragment } }
      )
     | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean } } | null };

export type AssetDeliveryQueryVariables = Exact<{
  requests: Array<AssetDeliveryRequest> | AssetDeliveryRequest;
  image?: ImageDeliveryInput | null | undefined;
}>;


export type AssetDeliveryQuery = { assetDelivery: Array<{ __typename: 'AssetDeliveryRow', id: string, kind: AssetCategory, mimeType: string | null, width: number | null, height: number | null, thumbhash: string | null, src: string | null, downloadUrl: string | null, altText: string | null, caption: string | null, customMetadata: unknown, transform: string | null, sources: Array<{ __typename: 'AssetDeliverySource', width: number, url: string }> }> };

export type OrphanedDocumentRowFragment = { __typename: 'OrphanedDocument', documentId: string | null, nodeId: string | null, parentNodeId: string | null, baselineVariantId: string | null, deletedAt: string | null, lastKnownName: string | null, lastKnownSlugPath: string | null, tree: TreeKind | null, wasPublished: boolean | null, sourceKind: string | null, sourceOpId: string | null, nodeType: string | null, isLive: boolean | null, deletedByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null } & { ' $fragmentName'?: 'OrphanedDocumentRowFragment' };

export type OrphanedDocumentsQueryVariables = Exact<{
  first: number;
  after?: string | null | undefined;
  trees?: Array<TreeKind> | TreeKind | null | undefined;
}>;


export type OrphanedDocumentsQuery = { orphanedDocuments: { __typename: 'OrphanedDocumentConnection', totalCount: number, nodes: Array<(
      { __typename: 'OrphanedDocument' }
      & { ' $fragmentRefs'?: { 'OrphanedDocumentRowFragment': OrphanedDocumentRowFragment } }
    ) | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } | null };

export type DocumentPublishHistoryRowFragment = { __typename: 'DocumentPublishHistory', rowId: string, variantId: string | null, publishId: string | null, action: PublishHistoryAction, createdAt: string, publishedByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null, createdByUser: { __typename: 'UserProfile', name: string | null, image: string | null, kind: ActorKind } | null } & { ' $fragmentName'?: 'DocumentPublishHistoryRowFragment' };

export type DocumentPublishHistoryQueryVariables = Exact<{
  documentId: string;
  first: number;
  after?: string | null | undefined;
  condition?: DocumentPublishHistoryCondition | null | undefined;
}>;


export type DocumentPublishHistoryQuery = { document: { __typename: 'Document', rowId: string, documentPublishHistories: { __typename: 'DocumentPublishHistoryConnection', totalCount: number, nodes: Array<(
        { __typename: 'DocumentPublishHistory' }
        & { ' $fragmentRefs'?: { 'DocumentPublishHistoryRowFragment': DocumentPublishHistoryRowFragment } }
      ) | null>, pageInfo: { __typename: 'PageInfo', hasNextPage: boolean, endCursor: string | null } } } | null };

export type DocumentPublishHistoryDiffQueryVariables = Exact<{
  historyId: string;
}>;


export type DocumentPublishHistoryDiffQuery = { documentPublishHistory: { __typename: 'DocumentPublishHistory', rowId: string, createdAt: string, content: unknown, metadata: unknown, previous: { __typename: 'DocumentPublishHistory', rowId: string, createdAt: string, content: unknown, metadata: unknown } | null } | null };

export type RestoreDeletedTreeNodeMutationVariables = Exact<{
  nodeId: string;
  targetParentId?: string | null | undefined;
  newSlug?: string | null | undefined;
  restoreToRoot?: boolean | null | undefined;
  newName?: string | null | undefined;
}>;


export type RestoreDeletedTreeNodeMutation = { restoreDeletedTreeNode: { __typename: 'RestoreDeletedTreeNodePayload', result:
      | (
        { __typename: 'DocumentFolder' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_DocumentFolder_Fragment': DocumentTreeRow_DocumentFolder_Fragment } }
      )
      | (
        { __typename: 'PageNode' }
        & { ' $fragmentRefs'?: { 'DocumentTreeRow_PageNode_Fragment': DocumentTreeRow_PageNode_Fragment } }
      )
     | null } | null };

export type RestoreDeletedSymbolNodeMutationVariables = Exact<{
  nodeId: string;
  targetParentId?: string | null | undefined;
  newSlug?: string | null | undefined;
  restoreToRoot?: boolean | null | undefined;
  newName?: string | null | undefined;
}>;


export type RestoreDeletedSymbolNodeMutation = { restoreDeletedSymbolNode: { __typename: 'RestoreDeletedSymbolNodePayload', result:
      | { __typename: 'Symbol', rowId: string, parentId: string | null, slug: string, slugPath: string, name: string, nodeType: SymbolTreeNodeType }
      | { __typename: 'SymbolFolder', rowId: string, parentId: string | null, slug: string, slugPath: string, name: string, nodeType: SymbolTreeNodeType }
     | null } | null };

export type RestoreDeletedTemplateNodeMutationVariables = Exact<{
  nodeId: string;
  targetParentId?: string | null | undefined;
  newSlug?: string | null | undefined;
  restoreToRoot?: boolean | null | undefined;
  newName?: string | null | undefined;
}>;


export type RestoreDeletedTemplateNodeMutation = { restoreDeletedTemplateNode: { __typename: 'RestoreDeletedTemplateNodePayload', result:
      | { __typename: 'Template', rowId: string, parentId: string | null, slug: string, slugPath: string, name: string, nodeType: TemplateTreeNodeType }
      | { __typename: 'TemplateFolder', rowId: string, parentId: string | null, slug: string, slugPath: string, name: string, nodeType: TemplateTreeNodeType }
     | null } | null };

export type RestoreDeletedAssetNodeMutationVariables = Exact<{
  nodeId: string;
  targetParentId?: string | null | undefined;
  newSlug?: string | null | undefined;
  restoreToRoot?: boolean | null | undefined;
  newName?: string | null | undefined;
}>;


export type RestoreDeletedAssetNodeMutation = { restoreDeletedAssetNode: { __typename: 'RestoreDeletedAssetNodePayload', result:
      | { __typename: 'AssetFolder', rowId: string, parentId: string | null, slug: string, slugPath: string, name: string, nodeType: AssetTreeNodeType }
      | { __typename: 'AssetNode', rowId: string, parentId: string | null, slug: string, slugPath: string, name: string, nodeType: AssetTreeNodeType }
     | null } | null };

export type PurgeDeletedTreeNodeMutationVariables = Exact<{
  nodeId: string;
}>;


export type PurgeDeletedTreeNodeMutation = { purgeDeletedTreeNode: { __typename: 'PurgeDeletedTreeNodePayload', result: number | null } | null };

export type EmptyDocumentTrashMutationVariables = Exact<{ [key: string]: never; }>;


export type EmptyDocumentTrashMutation = { emptyDocumentTrash: { __typename: 'EmptyDocumentTrashPayload', result: number | null } | null };

export type PurgeDeletedSymbolNodeMutationVariables = Exact<{
  nodeId: string;
}>;


export type PurgeDeletedSymbolNodeMutation = { purgeDeletedSymbolNode: { __typename: 'PurgeDeletedSymbolNodePayload', result: number | null } | null };

export type EmptySymbolTrashMutationVariables = Exact<{ [key: string]: never; }>;


export type EmptySymbolTrashMutation = { emptySymbolTrash: { __typename: 'EmptySymbolTrashPayload', result: number | null } | null };

export type PurgeDeletedTemplateNodeMutationVariables = Exact<{
  nodeId: string;
}>;


export type PurgeDeletedTemplateNodeMutation = { purgeDeletedTemplateNode: { __typename: 'PurgeDeletedTemplateNodePayload', result: number | null } | null };

export type EmptyTemplateTrashMutationVariables = Exact<{ [key: string]: never; }>;


export type EmptyTemplateTrashMutation = { emptyTemplateTrash: { __typename: 'EmptyTemplateTrashPayload', result: number | null } | null };

export type PurgeDeletedAssetNodeMutationVariables = Exact<{
  nodeId: string;
}>;


export type PurgeDeletedAssetNodeMutation = { purgeDeletedAssetNode: { __typename: 'PurgeDeletedAssetNodePayload', result: number | null } | null };

export type EmptyAssetTrashMutationVariables = Exact<{ [key: string]: never; }>;


export type EmptyAssetTrashMutation = { emptyAssetTrash: { __typename: 'EmptyAssetTrashPayload', result: number | null } | null };

export type RestoreDocumentContentMutationVariables = Exact<{
  historyId: string;
  variantId?: string | null | undefined;
}>;


export type RestoreDocumentContentMutation = { restoreDocumentContent: { __typename: 'RestoreDocumentContentPayload', result: { __typename: 'DocumentVariant', rowId: string, documentId: string } | null } | null };

export type DocumentContentRestoredSubscriptionVariables = Exact<{
  documentId: string;
}>;


export type DocumentContentRestoredSubscription = { documentContentRestored: { __typename: 'DocumentContentRestoredPayload', event: string, id: string | null } | null };

export type FetchedVariantFragment = { __typename: 'DocumentVariant', rowId: string, documentId: string, displayName: string, startAt: string | null, endAt: string | null } & { ' $fragmentName'?: 'FetchedVariantFragment' };

export type FetchPublishedPageBySlugQueryVariables = Exact<{
  slugPath: string;
  context?: DocumentVariantContextInput | null | undefined;
}>;


export type FetchPublishedPageBySlugQuery = { resolvePublishedPage: { __typename: 'PublishedTree', resolvedDocument: unknown, inlinedSymbolIds: Array<string>, document: { __typename: 'Document', resolvedVariant: (
        { __typename: 'DocumentVariant', metadata: unknown }
        & { ' $fragmentRefs'?: { 'FetchedVariantFragment': FetchedVariantFragment } }
      ) | null } | null } | null };

export type FetchDraftPageBySlugQueryVariables = Exact<{
  slugPath: string;
  context?: DocumentVariantContextInput | null | undefined;
}>;


export type FetchDraftPageBySlugQuery = { resolvePage:
    | { __typename: 'DocumentFolder' }
    | { __typename: 'PageNode', resolvedDocument: unknown, inlinedSymbolIds: Array<string>, document: { __typename: 'Document', resolvedVariant: (
          { __typename: 'DocumentVariant', metadata: unknown }
          & { ' $fragmentRefs'?: { 'FetchedVariantFragment': FetchedVariantFragment } }
        ) | null, documentVariants: { __typename: 'DocumentVariantConnection', nodes: Array<{ __typename: 'DocumentVariant', rowId: string, displayName: string } | null> } } | null }
   | null };

export type FetchPublishedSymbolBySlugQueryVariables = Exact<{
  slugPath: string;
  context?: DocumentVariantContextInput | null | undefined;
}>;


export type FetchPublishedSymbolBySlugQuery = { resolvePublishedSymbol: { __typename: 'PublishedSymbolTree', resolvedDocument: unknown, inlinedSymbolIds: Array<string>, document: { __typename: 'Document', resolvedVariant: (
        { __typename: 'DocumentVariant', metadata: unknown }
        & { ' $fragmentRefs'?: { 'FetchedVariantFragment': FetchedVariantFragment } }
      ) | null } | null } | null };

export type FetchDraftSymbolBySlugQueryVariables = Exact<{
  slugPath: string;
  context?: DocumentVariantContextInput | null | undefined;
}>;


export type FetchDraftSymbolBySlugQuery = { resolveSymbol:
    | { __typename: 'Symbol', resolvedDocument: unknown, inlinedSymbolIds: Array<string>, document: { __typename: 'Document', resolvedVariant: (
          { __typename: 'DocumentVariant', metadata: unknown }
          & { ' $fragmentRefs'?: { 'FetchedVariantFragment': FetchedVariantFragment } }
        ) | null } | null }
    | { __typename: 'SymbolFolder' }
   | null };

type SymbolTreeRow_Symbol_Fragment = { __typename: 'Symbol', documentId: string | null, rowId: string, parentId: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: SymbolTreeNodeType, icon: string | null } & { ' $fragmentName'?: 'SymbolTreeRow_Symbol_Fragment' };

type SymbolTreeRow_SymbolFolder_Fragment = { __typename: 'SymbolFolder', rowId: string, parentId: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: SymbolTreeNodeType, icon: string | null } & { ' $fragmentName'?: 'SymbolTreeRow_SymbolFolder_Fragment' };

export type SymbolTreeRowFragment =
  | SymbolTreeRow_Symbol_Fragment
  | SymbolTreeRow_SymbolFolder_Fragment
;

export type FetchSymbolTreeNodeQueryVariables = Exact<{
  rowId: string;
}>;


export type FetchSymbolTreeNodeQuery = { symbolTrees: { __typename: 'SymbolTreeConnection', nodes: Array<
      | (
        { __typename: 'Symbol', defaultVariant: { __typename: 'DocumentVariant', rowId: string } | null }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null> } | null };

export type FetchSymbolSubtreeQueryVariables = Exact<{
  rootId?: string | null | undefined;
}>;


export type FetchSymbolSubtreeQuery = { subtree: { __typename: 'SymbolTreeConnection', nodes: Array<
      | (
        { __typename: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null> } | null };

export type AddSymbolNodeMutationVariables = Exact<{
  parentId?: string | null | undefined;
  slug?: string | null | undefined;
  name?: string | null | undefined;
  documentId?: string | null | undefined;
  nodeType?: SymbolTreeNodeType | null | undefined;
}>;


export type AddSymbolNodeMutation = { created: { __typename: 'AddSymbolNodePayload', result:
      | (
        { __typename: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type AddSymbolFolderMutationVariables = Exact<{
  parentId?: string | null | undefined;
  name?: string | null | undefined;
}>;


export type AddSymbolFolderMutation = { created: { __typename: 'AddSymbolNodePayload', result:
      | (
        { __typename: 'Symbol', rowId: string }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder', rowId: string }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type MoveSymbolNodeMutationVariables = Exact<{
  nodeId?: string | null | undefined;
  newParentId?: string | null | undefined;
  newOrderIndex?: string | null | undefined;
}>;


export type MoveSymbolNodeMutation = { moveSymbolNode: { __typename: 'MoveSymbolNodePayload', result:
      | (
        { __typename: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type ReorderSymbolNodeMutationVariables = Exact<{
  nodeId: string;
  newOrderIndex: string;
}>;


export type ReorderSymbolNodeMutation = { reorderSymbolNode: { __typename: 'ReorderSymbolNodePayload', result:
      | { __typename: 'Symbol', rowId: string, orderIndex: string, sortPath: string }
      | { __typename: 'SymbolFolder', rowId: string, orderIndex: string, sortPath: string }
     | null } | null };

export type DeleteSymbolNodeMutationVariables = Exact<{
  nodeId: string;
}>;


export type DeleteSymbolNodeMutation = { deleteSymbolNode: { __typename: 'DeleteSymbolNodePayload', result: string | null } | null };

export type RenameSymbolNodeMutationVariables = Exact<{
  rowId: string;
  name: string;
}>;


export type RenameSymbolNodeMutation = { renameSymbolNodeName: { __typename: 'RenameSymbolNodeNamePayload', result:
      | (
        { __typename: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type SymbolTreeChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type SymbolTreeChangedSubscription = { symbolTreeChanged: { __typename: 'SymbolTreeChangedPayload', event: string, id: string | null, row:
      | (
        { __typename: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type CreateSymbolMutationVariables = Exact<{
  input: CreateSymbolInput;
}>;


export type CreateSymbolMutation = { created: { __typename: 'CreateSymbolPayload', id: string, documentId: string, result:
      | (
        { __typename: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type CreateSymbolFromContentMutationVariables = Exact<{
  symbolId: string;
  data: string;
  name: string;
  slug: string;
}>;


export type CreateSymbolFromContentMutation = { created: { __typename: 'CreateSymbolWithDocumentPayload', result:
      | (
        { __typename: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type UpdateSymbolNodeMutationVariables = Exact<{
  rowId: string;
  name: string;
  slug?: string | null | undefined;
  icon?: string | null | undefined;
}>;


export type UpdateSymbolNodeMutation = { updateSymbolNode: { __typename: 'UpdateSymbolNodePayload', result:
      | (
        { __typename: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

export type DuplicateSymbolNodeMutationVariables = Exact<{
  rowId: string;
  orderIndex: string;
}>;


export type DuplicateSymbolNodeMutation = { duplicateSymbolNode: { __typename: 'DuplicateSymbolNodePayload', result:
      | (
        { __typename: 'Symbol' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_Symbol_Fragment': SymbolTreeRow_Symbol_Fragment } }
      )
      | (
        { __typename: 'SymbolFolder' }
        & { ' $fragmentRefs'?: { 'SymbolTreeRow_SymbolFolder_Fragment': SymbolTreeRow_SymbolFolder_Fragment } }
      )
     | null } | null };

type TemplateTreeRow_Template_Fragment = { __typename: 'Template', documentId: string | null, rowId: string, parentId: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: TemplateTreeNodeType, icon: string | null } & { ' $fragmentName'?: 'TemplateTreeRow_Template_Fragment' };

type TemplateTreeRow_TemplateFolder_Fragment = { __typename: 'TemplateFolder', rowId: string, parentId: string | null, slug: string, slugPath: string, orderIndex: string, sortPath: string, name: string, nodeType: TemplateTreeNodeType, icon: string | null } & { ' $fragmentName'?: 'TemplateTreeRow_TemplateFolder_Fragment' };

export type TemplateTreeRowFragment =
  | TemplateTreeRow_Template_Fragment
  | TemplateTreeRow_TemplateFolder_Fragment
;

export type FetchTemplateTreeNodeQueryVariables = Exact<{
  rowId: string;
}>;


export type FetchTemplateTreeNodeQuery = { templateTrees: { __typename: 'TemplateTreeConnection', nodes: Array<
      | (
        { __typename: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null> } | null };

export type FetchTemplateSubtreeQueryVariables = Exact<{
  rootId?: string | null | undefined;
}>;


export type FetchTemplateSubtreeQuery = { subtree: { __typename: 'TemplateTreeConnection', nodes: Array<
      | (
        { __typename: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null> } | null };

export type AddTemplateNodeMutationVariables = Exact<{
  parentId?: string | null | undefined;
  slug?: string | null | undefined;
  name?: string | null | undefined;
  documentId?: string | null | undefined;
  nodeType?: TemplateTreeNodeType | null | undefined;
}>;


export type AddTemplateNodeMutation = { created: { __typename: 'AddTemplateNodePayload', result:
      | (
        { __typename: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type AddTemplateFolderMutationVariables = Exact<{
  parentId?: string | null | undefined;
  name?: string | null | undefined;
}>;


export type AddTemplateFolderMutation = { created: { __typename: 'AddTemplateNodePayload', result:
      | (
        { __typename: 'Template', rowId: string }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder', rowId: string }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type MoveTemplateNodeMutationVariables = Exact<{
  nodeId?: string | null | undefined;
  newParentId?: string | null | undefined;
  newOrderIndex?: string | null | undefined;
}>;


export type MoveTemplateNodeMutation = { moveTemplateNode: { __typename: 'MoveTemplateNodePayload', result:
      | (
        { __typename: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type ReorderTemplateNodeMutationVariables = Exact<{
  nodeId: string;
  newOrderIndex: string;
}>;


export type ReorderTemplateNodeMutation = { reorderTemplateNode: { __typename: 'ReorderTemplateNodePayload', result:
      | { __typename: 'Template', rowId: string, orderIndex: string, sortPath: string }
      | { __typename: 'TemplateFolder', rowId: string, orderIndex: string, sortPath: string }
     | null } | null };

export type DeleteTemplateNodeMutationVariables = Exact<{
  nodeId: string;
}>;


export type DeleteTemplateNodeMutation = { deleteTemplateNode: { __typename: 'DeleteTemplateNodePayload', result: string | null } | null };

export type RenameTemplateNodeMutationVariables = Exact<{
  rowId: string;
  name: string;
}>;


export type RenameTemplateNodeMutation = { renameTemplateNodeName: { __typename: 'RenameTemplateNodeNamePayload', result:
      | (
        { __typename: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type TemplateTreeChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type TemplateTreeChangedSubscription = { templateTreeChanged: { __typename: 'TemplateTreeChangedPayload', event: string, id: string | null, row:
      | (
        { __typename: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type CreateTemplateMutationVariables = Exact<{
  input: CreateTemplateInput;
}>;


export type CreateTemplateMutation = { created: { __typename: 'CreateTemplatePayload', id: string, documentId: string, result:
      | (
        { __typename: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type UpdateTemplateNodeMutationVariables = Exact<{
  rowId: string;
  name: string;
  slug?: string | null | undefined;
  icon?: string | null | undefined;
}>;


export type UpdateTemplateNodeMutation = { updateTemplateNode: { __typename: 'UpdateTemplateNodePayload', result:
      | (
        { __typename: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type DuplicateTemplateNodeMutationVariables = Exact<{
  rowId: string;
  orderIndex: string;
}>;


export type DuplicateTemplateNodeMutation = { duplicateTemplateNode: { __typename: 'DuplicateTemplateNodePayload', result:
      | (
        { __typename: 'Template' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_Template_Fragment': TemplateTreeRow_Template_Fragment } }
      )
      | (
        { __typename: 'TemplateFolder' }
        & { ' $fragmentRefs'?: { 'TemplateTreeRow_TemplateFolder_Fragment': TemplateTreeRow_TemplateFolder_Fragment } }
      )
     | null } | null };

export type TemplateDraftQueryVariables = Exact<{
  documentId: string;
}>;


export type TemplateDraftQuery = { documentVariants: { __typename: 'DocumentVariantConnection', nodes: Array<{ __typename: 'DocumentVariant', rowId: string, draftMetadata: unknown } | null> } | null };

export type CheckTreeSlugQueryVariables = Exact<{
  tree: TreeKind;
  slug: string;
  parentId?: string | null | undefined;
}>;


export type CheckTreeSlugQuery = { checkTreeSlug: { __typename: 'TreeSlugCheck', slugPath: string | null, problem: TreeSlugProblem | null, holderName: string | null } | null };

export type ContentCollectionItemFragment = { __typename: 'CollectionItem', rowId: string, revision: number, status: DocumentStatus | null, orderIndex: string | null, createdAt: string, updatedAt: string, publishedAt: string | null } & { ' $fragmentName'?: 'ContentCollectionItemFragment' };

export type ContentCollectionItemReadFragment = (
  { __typename: 'CollectionItem', liveData?: unknown, draftData?: unknown, orderKey: string | null, treePath: Array<string | null> | null, slugPath: string | null }
  & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
) & { ' $fragmentName'?: 'ContentCollectionItemReadFragment' };

export type ContentCollectionPageItemFragment = (
  { __typename: 'CollectionItem', liveData?: unknown, draftData?: unknown, orderKey: string | null, treePath: Array<string | null> | null, slugPath: string | null, ancestorsList?: Array<(
    { __typename: 'CollectionItem', liveData?: unknown, draftData?: unknown, orderKey: string | null, treePath: Array<string | null> | null, slugPath: string | null }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
  ) | null> | null, referencedItemsList?: Array<(
    { __typename: 'CollectionItem', ancestorsList?: Array<(
      { __typename: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemReadFragment': ContentCollectionItemReadFragment } }
    ) | null> | null }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemReadFragment': ContentCollectionItemReadFragment } }
  ) | null> | null }
  & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
) & { ' $fragmentName'?: 'ContentCollectionPageItemFragment' };

export type ContentCollectionItemDraftFragment = (
  { __typename: 'CollectionItem', draftData: unknown, orderKey: string | null, treePath: Array<string | null> | null, slugPath: string | null }
  & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
) & { ' $fragmentName'?: 'ContentCollectionItemDraftFragment' };

export type ContentCollectionReferrerFragment = { __typename: 'CollectionReferrer', data: unknown, item: (
    { __typename: 'CollectionItem', orderKey: string | null, treePath: Array<string | null> | null, slugPath: string | null }
    & { ' $fragmentRefs'?: { 'ContentCollectionItemFragment': ContentCollectionItemFragment } }
  ) } & { ' $fragmentName'?: 'ContentCollectionReferrerFragment' };

export type ContentCollectionItemsQueryVariables = Exact<{
  collection: string;
  published: boolean;
  filter?: unknown;
  sort?: string | null | undefined;
  desc?: boolean | null | undefined;
  search?: string | null | undefined;
  after?: string | null | undefined;
  offset?: number | null | undefined;
  first?: number | null | undefined;
  fields?: Array<string | null | undefined> | string | null | undefined;
  expand?: unknown;
  withExpand?: boolean;
  withAncestors?: boolean;
  withReferencedAncestors?: boolean;
  referencedBy?: Array<CollectionReferrersRead> | CollectionReferrersRead;
  withReferencedBy?: boolean;
}>;


export type ContentCollectionItemsQuery = { collectionItemsList: Array<(
    { __typename: 'CollectionItem', referencedBy?: Array<{ __typename: 'CollectionReferrersEntry', referrers: Array<(
        { __typename: 'CollectionReferrer' }
        & { ' $fragmentRefs'?: { 'ContentCollectionReferrerFragment': ContentCollectionReferrerFragment } }
      )> }> }
    & { ' $fragmentRefs'?: { 'ContentCollectionPageItemFragment': ContentCollectionPageItemFragment } }
  ) | null> | null };

export type ContentCollectionItemsBatchQueryVariables = Exact<{
  queries: Array<CollectionItemsRead> | CollectionItemsRead;
  published: boolean;
  fields?: Array<string | null | undefined> | string | null | undefined;
  expand?: unknown;
  withExpand?: boolean;
  withAncestors?: boolean;
  withReferencedAncestors?: boolean;
}>;


export type ContentCollectionItemsBatchQuery = { collectionItemsBatch: Array<{ __typename: 'CollectionItemsBatchEntry', items: Array<(
      { __typename: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionPageItemFragment': ContentCollectionPageItemFragment } }
    ) | null> }> };

export type ContentCollectionItemsCountQueryVariables = Exact<{
  collection: string;
  published: boolean;
  filter?: unknown;
  search?: string | null | undefined;
  cap?: number | null | undefined;
}>;


export type ContentCollectionItemsCountQuery = { collectionItemsCount: number | null };

export type ContentCreateCollectionItemMutationVariables = Exact<{
  collection: string;
  data: unknown;
  orderIndex?: string | null | undefined;
  read?: boolean;
}>;


export type ContentCreateCollectionItemMutation = { item: { __typename: 'CreateCollectionItemPayload', result: { __typename: 'CollectionItem', rowId: string, revision: number } & (
      { __typename: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) & { __typename: 'CollectionItem' } | null } | null };

export type ContentUpdateCollectionItemMutationVariables = Exact<{
  id: string;
  data: unknown;
  revision: number;
  read?: boolean;
}>;


export type ContentUpdateCollectionItemMutation = { item: { __typename: 'UpdateCollectionItemPayload', result: { __typename: 'CollectionItem', rowId: string, revision: number } & (
      { __typename: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) & { __typename: 'CollectionItem' } | null } | null };

export type ContentDeleteCollectionItemMutationVariables = Exact<{
  id: string;
  revision: number;
  read?: boolean;
}>;


export type ContentDeleteCollectionItemMutation = { item: { __typename: 'DeleteCollectionItemPayload', result: { __typename: 'CollectionItem', rowId: string, revision: number } & (
      { __typename: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) & { __typename: 'CollectionItem' } | null } | null };

export type ContentRestoreCollectionItemMutationVariables = Exact<{
  id: string;
  revision: number;
  data?: unknown;
  parentId?: string | null | undefined;
  toRoot?: boolean | null | undefined;
  read?: boolean;
}>;


export type ContentRestoreCollectionItemMutation = { item: { __typename: 'RestoreCollectionItemPayload', result: { __typename: 'CollectionItem', rowId: string, revision: number } & (
      { __typename: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) & { __typename: 'CollectionItem' } | null } | null };

export type ContentMoveCollectionItemMutationVariables = Exact<{
  id: string;
  orderIndex: string;
  read?: boolean;
}>;


export type ContentMoveCollectionItemMutation = { item: { __typename: 'MoveCollectionItemPayload', result: { __typename: 'CollectionItem', rowId: string, revision: number } & (
      { __typename: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) & { __typename: 'CollectionItem' } | null } | null };

export type ContentPublishCollectionItemMutationVariables = Exact<{
  id: string;
}>;


export type ContentPublishCollectionItemMutation = { queueCollectionItemPublish: { __typename: 'QueueCollectionItemPublishPayload', result:
      | { __typename: 'PublishOperationAdd', rowId: string }
      | { __typename: 'PublishOperationDelete', rowId: string }
      | { __typename: 'PublishOperationMove', rowId: string }
      | { __typename: 'PublishOperationPublishContent', rowId: string }
      | { __typename: 'PublishOperationRenameSlug', rowId: string }
      | { __typename: 'PublishOperationUnpublish', rowId: string }
      | { __typename: 'PublishOperationUpdateMetadata', rowId: string }
     | null } | null };

export type ContentUnpublishCollectionItemMutationVariables = Exact<{
  id: string;
}>;


export type ContentUnpublishCollectionItemMutation = { queueCollectionItemUnpublish: { __typename: 'QueueCollectionItemUnpublishPayload', result:
      | { __typename: 'PublishOperationAdd', rowId: string }
      | { __typename: 'PublishOperationDelete', rowId: string }
      | { __typename: 'PublishOperationMove', rowId: string }
      | { __typename: 'PublishOperationPublishContent', rowId: string }
      | { __typename: 'PublishOperationRenameSlug', rowId: string }
      | { __typename: 'PublishOperationUnpublish', rowId: string }
      | { __typename: 'PublishOperationUpdateMetadata', rowId: string }
     | null } | null };

export type ContentPatchCollectionItemMutationVariables = Exact<{
  collection: string;
  id: string;
  data: unknown;
  fields: Array<string> | string;
  revision?: number | null | undefined;
  read?: boolean;
}>;


export type ContentPatchCollectionItemMutation = { item: { __typename: 'CollectionItemWritePayload', id: string, revision: number, result?: (
      { __typename: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) | null } | null };

export type ContentUpsertCollectionItemMutationVariables = Exact<{
  collection: string;
  key: string;
  data: unknown;
  fields: Array<string> | string;
  read?: boolean;
}>;


export type ContentUpsertCollectionItemMutation = { item: { __typename: 'CollectionItemWritePayload', id: string, revision: number, created: boolean, result?: (
      { __typename: 'CollectionItem' }
      & { ' $fragmentRefs'?: { 'ContentCollectionItemDraftFragment': ContentCollectionItemDraftFragment } }
    ) | null } | null };

export type ContentImportCollectionItemsMutationVariables = Exact<{
  collection: string;
  items: unknown;
  upsert?: string | null | undefined;
}>;


export type ContentImportCollectionItemsMutation = { importCollectionItems: { __typename: 'ImportCollectionItemsPayload', ids: Array<string>, created: number, updated: number, unchanged: number } | null };

export type ContentCollectionChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type ContentCollectionChangedSubscription = { collectionChanged: { __typename: 'CollectionChangedPayload', event: string, itemIds: Array<string> | null, collection: { __typename: 'Collection', rowId: string, name: string } | null } | null };

export type ContentDocumentItemFragment = { __typename: 'DocumentItem', rowId: string, type: string | null, name: string, slugPath: string, treePath: Array<string | null>, status: DocumentStatus, data: unknown, publishedAt: string | null, createdAt: string, updatedAt: string, variant: { __typename: 'DocumentItemVariant', rowId: string, displayName: string, startAt: string | null, endAt: string | null } } & { ' $fragmentName'?: 'ContentDocumentItemFragment' };

export type ContentDocumentItemsBatchQueryVariables = Exact<{
  queries: Array<DocumentItemsRead> | DocumentItemsRead;
  published: boolean;
  ancestors: boolean;
}>;


export type ContentDocumentItemsBatchQuery = { documentItemsBatch: Array<{ __typename: 'DocumentItemsBatchEntry', items: Array<(
      { __typename: 'DocumentItem', ancestorsList?: Array<(
        { __typename: 'DocumentItem' }
        & { ' $fragmentRefs'?: { 'ContentDocumentItemFragment': ContentDocumentItemFragment } }
      ) | null> | null }
      & { ' $fragmentRefs'?: { 'ContentDocumentItemFragment': ContentDocumentItemFragment } }
    ) | null> }> };

export type ContentDocumentItemsCountQueryVariables = Exact<{
  published: boolean;
  context?: DocumentVariantContextInput | null | undefined;
  filter?: unknown;
  cap?: number | null | undefined;
}>;


export type ContentDocumentItemsCountQuery = { documentItemsCount: number | null };

export type ContentDocumentIndexChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type ContentDocumentIndexChangedSubscription = { documentIndexChanged: { __typename: 'DocumentIndexChangedPayload', event: string } | null };

type AssetFieldEnrichment_FileAsset_Fragment = { __typename: 'FileAsset', rowId: string, contentType: string, altText: string | null, caption: string | null, watermark: boolean, watermarkPosition: AssetAnchor | null, customMetadata: unknown, updatedAt: string } & { ' $fragmentName'?: 'AssetFieldEnrichment_FileAsset_Fragment' };

type AssetFieldEnrichment_ImageAsset_Fragment = { __typename: 'ImageAsset', width: number | null, height: number | null, thumbhash: string | null, rowId: string, contentType: string, altText: string | null, caption: string | null, watermark: boolean, watermarkPosition: AssetAnchor | null, customMetadata: unknown, updatedAt: string } & { ' $fragmentName'?: 'AssetFieldEnrichment_ImageAsset_Fragment' };

type AssetFieldEnrichment_VideoAsset_Fragment = { __typename: 'VideoAsset', width: number | null, height: number | null, rowId: string, contentType: string, altText: string | null, caption: string | null, watermark: boolean, watermarkPosition: AssetAnchor | null, customMetadata: unknown, updatedAt: string } & { ' $fragmentName'?: 'AssetFieldEnrichment_VideoAsset_Fragment' };

export type AssetFieldEnrichmentFragment =
  | AssetFieldEnrichment_FileAsset_Fragment
  | AssetFieldEnrichment_ImageAsset_Fragment
  | AssetFieldEnrichment_VideoAsset_Fragment
;

export type AssetFieldPreviewsQueryVariables = Exact<{
  ids: Array<string> | string;
}>;


export type AssetFieldPreviewsQuery = { assetPreviews: Array<
    | (
      { __typename: 'FileAsset' }
      & { ' $fragmentRefs'?: { 'AssetFieldEnrichment_FileAsset_Fragment': AssetFieldEnrichment_FileAsset_Fragment } }
    )
    | (
      { __typename: 'ImageAsset' }
      & { ' $fragmentRefs'?: { 'AssetFieldEnrichment_ImageAsset_Fragment': AssetFieldEnrichment_ImageAsset_Fragment } }
    )
    | (
      { __typename: 'VideoAsset' }
      & { ' $fragmentRefs'?: { 'AssetFieldEnrichment_VideoAsset_Fragment': AssetFieldEnrichment_VideoAsset_Fragment } }
    )
  > };

export type AssetWatermarkConfigQueryVariables = Exact<{ [key: string]: never; }>;


export type AssetWatermarkConfigQuery = { assetWatermarkConfig: { __typename: 'AssetWatermarkConfig', enabled: boolean, position: AssetAnchor, positions: Array<AssetAnchor> } };

export type AssetRecordChangedSubscriptionVariables = Exact<{ [key: string]: never; }>;


export type AssetRecordChangedSubscription = { assetChanged: { __typename: 'AssetChangedPayload', event: string, id: string | null } | null };

export const ManagedUserRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<ManagedUserRowFragment, unknown>;
export const IdentityProviderRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<IdentityProviderRowFragment, unknown>;
export const OauthClientRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"sessionHandoff"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<OauthClientRowFragment, unknown>;
export const AuthSettingsRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthSettingsRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthSetting"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passwordSignInEnabled"}},{"kind":"Field","name":{"kind":"Name","value":"passwordSignInBlockers"}},{"kind":"Field","name":{"kind":"Name","value":"secondFactorRequired"}},{"kind":"Field","name":{"kind":"Name","value":"canRequireSecondFactor"}},{"kind":"Field","name":{"kind":"Name","value":"passkeySignInEnabled"}}]}}]} as unknown as DocumentNode<AuthSettingsRowFragment, unknown>;
export const AuditEventRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuditEventRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"occurredAt"}},{"kind":"Field","name":{"kind":"Name","value":"targetKind"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"auditAction"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"auditId"}},{"kind":"Field","name":{"kind":"Name","value":"summary"}},{"kind":"Field","name":{"kind":"Name","value":"actor"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"viaClientId"}},{"kind":"Field","name":{"kind":"Name","value":"viaClient"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPageEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditSymbolEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditCollectionItemEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditVariantEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditTemplateEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditAssetEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPublishEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditUserEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetUserId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditOauthClientEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetClientId"}},{"kind":"Field","name":{"kind":"Name","value":"targetUserId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditIdentityProviderEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetProviderId"}}]}}]}}]} as unknown as DocumentNode<AuditEventRowFragment, unknown>;
export const AuditPublishChangeOptionFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuditPublishChangeOption"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPublishChange"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"label"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}},{"kind":"Field","name":{"kind":"Name","value":"variantName"}},{"kind":"Field","name":{"kind":"Name","value":"itemId"}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}}]}}]} as unknown as DocumentNode<AuditPublishChangeOptionFragment, unknown>;
export const AssetTreeRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<AssetTreeRowFragment, unknown>;
export const AssetGalleryAssetFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}}]} as unknown as DocumentNode<AssetGalleryAssetFragment, unknown>;
export const AssetGalleryItemFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}}]} as unknown as DocumentNode<AssetGalleryItemFragment, unknown>;
export const AssetVersionRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetVersionRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetVersion"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"version"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"uploadedAt"}},{"kind":"Field","name":{"kind":"Name","value":"replacedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"Field","name":{"kind":"Name","value":"uploadedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<AssetVersionRowFragment, unknown>;
export const AssetUploadAssetFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<AssetUploadAssetFragment, unknown>;
export const CollectionItemHistoryRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CollectionItemHistoryRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItemHistory"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<CollectionItemHistoryRowFragment, unknown>;
export const DocumentTreeRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DocumentTreeRowFragment, unknown>;
export const WorkspaceBreadcrumbDocumentFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"WorkspaceBreadcrumbDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<WorkspaceBreadcrumbDocumentFragment, unknown>;
export const DocumentVariantFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<DocumentVariantFragment, unknown>;
export const PublishOpFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}}]} as unknown as DocumentNode<PublishOpFragment, unknown>;
export const PublishSummaryFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishSummary"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<PublishSummaryFragment, unknown>;
export const UsageDocumentFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]} as unknown as DocumentNode<UsageDocumentFragment, unknown>;
export const UsageItemFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<UsageItemFragment, unknown>;
export const UsageReferenceFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageReference"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ContentRef"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"inDraft"}},{"kind":"Field","name":{"kind":"Name","value":"inPublished"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"sourceItem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}},{"kind":"Field","name":{"kind":"Name","value":"deletedName"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}},{"kind":"Field","name":{"kind":"Name","value":"deletedName"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]} as unknown as DocumentNode<UsageReferenceFragment, unknown>;
export const OrphanedDocumentRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OrphanedDocumentRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"OrphanedDocument"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"parentNodeId"}},{"kind":"Field","name":{"kind":"Name","value":"baselineVariantId"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastKnownName"}},{"kind":"Field","name":{"kind":"Name","value":"lastKnownSlugPath"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"wasPublished"}},{"kind":"Field","name":{"kind":"Name","value":"sourceKind"}},{"kind":"Field","name":{"kind":"Name","value":"sourceOpId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"isLive"}},{"kind":"Field","name":{"kind":"Name","value":"deletedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<OrphanedDocumentRowFragment, unknown>;
export const DocumentPublishHistoryRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentPublishHistoryRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentPublishHistory"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"publishedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<DocumentPublishHistoryRowFragment, unknown>;
export const FetchedVariantFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]} as unknown as DocumentNode<FetchedVariantFragment, unknown>;
export const SymbolTreeRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<SymbolTreeRowFragment, unknown>;
export const TemplateTreeRowFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<TemplateTreeRowFragment, unknown>;
export const ContentCollectionItemFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<ContentCollectionItemFragment, unknown>;
export const ContentCollectionItemReadFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemRead"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<ContentCollectionItemReadFragment, unknown>;
export const ContentCollectionPageItemFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionPageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"Field","name":{"kind":"Name","value":"referencedItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pExpand"},"value":{"kind":"Variable","name":{"kind":"Name","value":"expand"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemRead"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}}]} as unknown as DocumentNode<ContentCollectionPageItemFragment, unknown>;
export const ContentCollectionItemDraftFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<ContentCollectionItemDraftFragment, unknown>;
export const ContentCollectionReferrerFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionReferrer"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionReferrer"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"Field","name":{"kind":"Name","value":"data"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<ContentCollectionReferrerFragment, unknown>;
export const ContentDocumentItemFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentDocumentItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"data"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]} as unknown as DocumentNode<ContentDocumentItemFragment, unknown>;
export const AssetFieldEnrichmentFragmentDoc = {"kind":"Document","definitions":[{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetFieldEnrichment"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}}]}}]} as unknown as DocumentNode<AssetFieldEnrichmentFragment, unknown>;
export const AdminUsersDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminUsers"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"query"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"role"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UserRole"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"status"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUserStatus"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUserSort"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"searchManagedUsers"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pQuery"},"value":{"kind":"Variable","name":{"kind":"Name","value":"query"}}},{"kind":"Argument","name":{"kind":"Name","value":"pRole"},"value":{"kind":"Variable","name":{"kind":"Name","value":"role"}}},{"kind":"Argument","name":{"kind":"Name","value":"pStatus"},"value":{"kind":"Variable","name":{"kind":"Name","value":"status"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<AdminUsersQuery, AdminUsersQueryVariables>;
export const InviteUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"InviteUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"InvitationInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"inviteUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<InviteUserMutation, InviteUserMutationVariables>;
export const ResendInviteDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ResendInvite"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resendInvite"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"userId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"user"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<ResendInviteMutation, ResendInviteMutationVariables>;
export const RevokeInviteDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RevokeInvite"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"revokeInvite"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<RevokeInviteMutation, RevokeInviteMutationVariables>;
export const SetUserRoleDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetUserRole"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"role"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UserRole"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setUserRole"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRole"},"value":{"kind":"Variable","name":{"kind":"Name","value":"role"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<SetUserRoleMutation, SetUserRoleMutationVariables>;
export const BanUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"BanUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"reason"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"expiresAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"banUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pReason"},"value":{"kind":"Variable","name":{"kind":"Name","value":"reason"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pExpiresAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"expiresAt"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<BanUserMutation, BanUserMutationVariables>;
export const UnbanUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UnbanUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"unbanUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ManagedUserRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ManagedUserRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedUser"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"email"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"role"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"banned"}},{"kind":"Field","name":{"kind":"Name","value":"banReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastSeenAt"}},{"kind":"Field","name":{"kind":"Name","value":"hasPassword"}},{"kind":"Field","name":{"kind":"Name","value":"linkedProviderIds"}}]}}]} as unknown as DocumentNode<UnbanUserMutation, UnbanUserMutationVariables>;
export const RevokeUserSessionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RevokeUserSessions"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"revokeUserSessions"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<RevokeUserSessionsMutation, RevokeUserSessionsMutationVariables>;
export const DeleteUserDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteUser"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteUser"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteUserMutation, DeleteUserMutationVariables>;
export const AdminIdentityProvidersDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminIdentityProviders"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identityProviders"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"ListValue","values":[{"kind":"EnumValue","value":"DISPLAY_NAME_ASC"}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"IdentityProviderRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<AdminIdentityProvidersQuery, AdminIdentityProvidersQueryVariables>;
export const CreateIdentityProviderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateIdentityProvider"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProviderConfigInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createIdentityProvider"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identityProvider"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"IdentityProviderRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<CreateIdentityProviderMutation, CreateIdentityProviderMutationVariables>;
export const UpdateIdentityProviderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateIdentityProvider"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProviderConfigInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateIdentityProvider"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"id"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"identityProvider"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"IdentityProviderRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<UpdateIdentityProviderMutation, UpdateIdentityProviderMutationVariables>;
export const SetIdentityProviderEnabledDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetIdentityProviderEnabled"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"enabled"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setIdentityProviderEnabled"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pEnabled"},"value":{"kind":"Variable","name":{"kind":"Name","value":"enabled"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"IdentityProviderRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"IdentityProviderRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"IdentityProvider"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"issuer"}},{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"allowedDomains"}},{"kind":"Field","name":{"kind":"Name","value":"roleMapping"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"hasClientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"pkce"}},{"kind":"Field","name":{"kind":"Name","value":"callbackUrl"}}]}}]} as unknown as DocumentNode<SetIdentityProviderEnabledMutation, SetIdentityProviderEnabledMutationVariables>;
export const DeleteIdentityProviderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteIdentityProvider"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteIdentityProvider"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteIdentityProviderMutation, DeleteIdentityProviderMutationVariables>;
export const AdminOauthClientsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminOauthClients"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"managedOauthClients"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"ListValue","values":[{"kind":"EnumValue","value":"CREATED_AT_DESC"}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"sessionHandoff"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<AdminOauthClientsQuery, AdminOauthClientsQueryVariables>;
export const CreateOauthClientDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateOauthClient"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"OauthClientInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createOauthClient"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"client"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"sessionHandoff"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<CreateOauthClientMutation, CreateOauthClientMutationVariables>;
export const UpdateOauthClientDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateOauthClient"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"OauthClientUpdateInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateOauthClient"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"clientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}}},{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"client"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"sessionHandoff"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<UpdateOauthClientMutation, UpdateOauthClientMutationVariables>;
export const RotateClientSecretDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RotateClientSecret"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rotateClientSecret"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"clientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientSecret"}},{"kind":"Field","name":{"kind":"Name","value":"client"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"sessionHandoff"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<RotateClientSecretMutation, RotateClientSecretMutationVariables>;
export const SetOauthClientDisabledDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SetOauthClientDisabled"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"disabled"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"setOauthClientDisabled"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pClientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDisabled"},"value":{"kind":"Variable","name":{"kind":"Name","value":"disabled"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OauthClientRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OauthClientRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ManagedOauthClient"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"disabled"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"hasSecret"}},{"kind":"Field","name":{"kind":"Name","value":"redirectUris"}},{"kind":"Field","name":{"kind":"Name","value":"applicationType"}},{"kind":"Field","name":{"kind":"Name","value":"skipConsent"}},{"kind":"Field","name":{"kind":"Name","value":"sessionHandoff"}},{"kind":"Field","name":{"kind":"Name","value":"tokenEndpointAuthMethod"}},{"kind":"Field","name":{"kind":"Name","value":"jwks"}},{"kind":"Field","name":{"kind":"Name","value":"jwksUri"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"owner"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<SetOauthClientDisabledMutation, SetOauthClientDisabledMutationVariables>;
export const DeleteOauthClientDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteOauthClient"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteOauthClient"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pClientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteOauthClientMutation, DeleteOauthClientMutationVariables>;
export const AdminAuthSettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminAuthSettings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"currentAuthSettings"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthSettingsRow"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthSettingsRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthSetting"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passwordSignInEnabled"}},{"kind":"Field","name":{"kind":"Name","value":"passwordSignInBlockers"}},{"kind":"Field","name":{"kind":"Name","value":"secondFactorRequired"}},{"kind":"Field","name":{"kind":"Name","value":"canRequireSecondFactor"}},{"kind":"Field","name":{"kind":"Name","value":"passkeySignInEnabled"}}]}}]} as unknown as DocumentNode<AdminAuthSettingsQuery, AdminAuthSettingsQueryVariables>;
export const UpdateAuthSettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateAuthSettings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"passwordSignIn"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"secondFactor"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"passkeySignIn"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateAuthSettings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pPasswordSignInEnabled"},"value":{"kind":"Variable","name":{"kind":"Name","value":"passwordSignIn"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSecondFactorRequired"},"value":{"kind":"Variable","name":{"kind":"Name","value":"secondFactor"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pPasskeySignInEnabled"},"value":{"kind":"Variable","name":{"kind":"Name","value":"passkeySignIn"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuthSettingsRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuthSettingsRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuthSetting"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passwordSignInEnabled"}},{"kind":"Field","name":{"kind":"Name","value":"passwordSignInBlockers"}},{"kind":"Field","name":{"kind":"Name","value":"secondFactorRequired"}},{"kind":"Field","name":{"kind":"Name","value":"canRequireSecondFactor"}},{"kind":"Field","name":{"kind":"Name","value":"passkeySignInEnabled"}}]}}]} as unknown as DocumentNode<UpdateAuthSettingsMutation, UpdateAuthSettingsMutationVariables>;
export const AdminAuditEventsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminAuditEvents"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"actorUserId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetKind"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditTargetKind"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"action"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEventAction"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"from"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"to"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEventSort"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"auditEvents"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pActorUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"actorUserId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTargetKind"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetKind"}}},{"kind":"Argument","name":{"kind":"Name","value":"pAction"},"value":{"kind":"Variable","name":{"kind":"Name","value":"action"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFrom"},"value":{"kind":"Variable","name":{"kind":"Name","value":"from"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTo"},"value":{"kind":"Variable","name":{"kind":"Name","value":"to"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuditEventRow"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuditEventRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"occurredAt"}},{"kind":"Field","name":{"kind":"Name","value":"targetKind"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"auditAction"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"auditId"}},{"kind":"Field","name":{"kind":"Name","value":"summary"}},{"kind":"Field","name":{"kind":"Name","value":"actor"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"viaClientId"}},{"kind":"Field","name":{"kind":"Name","value":"viaClient"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPageEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditSymbolEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditCollectionItemEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditVariantEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditTemplateEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditAssetEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPublishEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditUserEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetUserId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditOauthClientEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetClientId"}},{"kind":"Field","name":{"kind":"Name","value":"targetUserId"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditIdentityProviderEvent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetProviderId"}}]}}]}}]} as unknown as DocumentNode<AdminAuditEventsQuery, AdminAuditEventsQueryVariables>;
export const AdminAuditEventsCountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminAuditEventsCount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"actorUserId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetKind"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditTargetKind"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"action"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AuditEventAction"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"from"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"to"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"auditEventsCount"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pActorUserId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"actorUserId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTargetKind"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetKind"}}},{"kind":"Argument","name":{"kind":"Name","value":"pAction"},"value":{"kind":"Variable","name":{"kind":"Name","value":"action"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFrom"},"value":{"kind":"Variable","name":{"kind":"Name","value":"from"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTo"},"value":{"kind":"Variable","name":{"kind":"Name","value":"to"}}}]}]}}]} as unknown as DocumentNode<AdminAuditEventsCountQuery, AdminAuditEventsCountQueryVariables>;
export const AdminActorOptionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AdminActorOptions"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"query"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"searchActors"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pQuery"},"value":{"kind":"Variable","name":{"kind":"Name","value":"query"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]}}]} as unknown as DocumentNode<AdminActorOptionsQuery, AdminActorOptionsQueryVariables>;
export const AuditPublishDetailDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AuditPublishDetail"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"auditId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"focusId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"auditPublishDetail"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"auditId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"auditId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"opCount"}},{"kind":"Field","name":{"kind":"Name","value":"appliedCount"}},{"kind":"Field","name":{"kind":"Name","value":"failedCount"}},{"kind":"Field","name":{"kind":"Name","value":"skippedCount"}},{"kind":"Field","name":{"kind":"Name","value":"affectedDocs"}},{"kind":"Field","name":{"kind":"Name","value":"contributorProfiles"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"treeChangesDetail"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"add"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"move"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"renameSlug"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}}]}},{"kind":"Field","name":{"kind":"Name","value":"updateMetadata"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"delete"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"targetId"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"focused"},"name":{"kind":"Name","value":"changes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pTargetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"focusId"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuditPublishChangeOption"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"changes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"totalCount"}},{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuditPublishChangeOption"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuditPublishChangeOption"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPublishChange"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"label"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}},{"kind":"Field","name":{"kind":"Name","value":"variantName"}},{"kind":"Field","name":{"kind":"Name","value":"itemId"}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}}]}}]} as unknown as DocumentNode<AuditPublishDetailQuery, AuditPublishDetailQueryVariables>;
export const AuditPublishChangeOptionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AuditPublishChangeOptions"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"auditId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"auditPublishDetail"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"auditId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"auditId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"changes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AuditPublishChangeOption"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AuditPublishChangeOption"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AuditPublishChange"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"label"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}},{"kind":"Field","name":{"kind":"Name","value":"variantName"}},{"kind":"Field","name":{"kind":"Name","value":"itemId"}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}}]}}]} as unknown as DocumentNode<AuditPublishChangeOptionsQuery, AuditPublishChangeOptionsQueryVariables>;
export const AuditPublishChangeDiffDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AuditPublishChangeDiff"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"auditPublishChange"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"beforeDocumentHistory"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"content"}},{"kind":"Field","name":{"kind":"Name","value":"metadata"}}]}},{"kind":"Field","name":{"kind":"Name","value":"afterDocumentHistory"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"content"}},{"kind":"Field","name":{"kind":"Name","value":"metadata"}}]}},{"kind":"Field","name":{"kind":"Name","value":"beforeItemHistory"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"data"}}]}},{"kind":"Field","name":{"kind":"Name","value":"afterItemHistory"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"data"}}]}}]}}]}}]} as unknown as DocumentNode<AuditPublishChangeDiffQuery, AuditPublishChangeDiffQueryVariables>;
export const PublicLoginOptionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"PublicLoginOptions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"loginOptions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"passwordSignInEnabled"}},{"kind":"Field","name":{"kind":"Name","value":"passkeySignInEnabled"}}]}},{"kind":"Field","name":{"kind":"Name","value":"publicIdentityProviders"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"providerId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}}]}}]}}]}}]} as unknown as DocumentNode<PublicLoginOptionsQuery, PublicLoginOptionsQueryVariables>;
export const AuthorizedAppsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AuthorizedApps"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"authorizedApps"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"GRANTED_AT_DESC"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"scopes"}},{"kind":"Field","name":{"kind":"Name","value":"grantedAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastUsedAt"}}]}}]}}]}}]} as unknown as DocumentNode<AuthorizedAppsQuery, AuthorizedAppsQueryVariables>;
export const RevokeAppAccessDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RevokeAppAccess"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"revokeAppAccess"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pClientId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clientId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<RevokeAppAccessMutation, RevokeAppAccessMutationVariables>;
export const AvatarUploadConfigDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AvatarUploadConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"avatarUploadConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"maxBytes"}},{"kind":"Field","name":{"kind":"Name","value":"acceptedTypes"}}]}}]}}]} as unknown as DocumentNode<AvatarUploadConfigQuery, AvatarUploadConfigQueryVariables>;
export const CreateAvatarUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateAvatarUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAvatarUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAvatarUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"userAssetId"}},{"kind":"Field","name":{"kind":"Name","value":"method"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"headers"}}]}}]}}]} as unknown as DocumentNode<CreateAvatarUploadMutation, CreateAvatarUploadMutationVariables>;
export const FinalizeAvatarUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"FinalizeAvatarUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"userAssetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"finalizeAvatarUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"userAssetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"userAssetId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"image"}}]}}]}}]} as unknown as DocumentNode<FinalizeAvatarUploadMutation, FinalizeAvatarUploadMutationVariables>;
export const RemoveAvatarDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RemoveAvatar"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"removeAvatar"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<RemoveAvatarMutation, RemoveAvatarMutationVariables>;
export const FetchAssetFolderSubtreeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchAssetFolderSubtree"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"subtree"},"name":{"kind":"Name","value":"assetFolderSubtree"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pRootId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<FetchAssetFolderSubtreeQuery, FetchAssetFolderSubtreeQueryVariables>;
export const AddAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTreeNodeType"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pAssetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<AddAssetNodeMutation, AddAssetNodeMutationVariables>;
export const AddAssetFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddAssetFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<AddAssetFolderMutation, AddAssetFolderMutationVariables>;
export const MoveAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MoveAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<MoveAssetNodeMutation, MoveAssetNodeMutationVariables>;
export const ReorderAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}}]}}]}}]}}]} as unknown as DocumentNode<ReorderAssetNodeMutation, ReorderAssetNodeMutationVariables>;
export const DeleteAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteAssetNodeMutation, DeleteAssetNodeMutationVariables>;
export const RenameAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RenameAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameAssetNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<RenameAssetNodeMutation, RenameAssetNodeMutationVariables>;
export const AssetTreeChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"AssetTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"row"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetId"}}]}}]}}]} as unknown as DocumentNode<AssetTreeChangedSubscription, AssetTreeChangedSubscriptionVariables>;
export const LiveAssetIdsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LiveAssetIds"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"ids"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetPreviews"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"ids"},"value":{"kind":"Variable","name":{"kind":"Name","value":"ids"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]} as unknown as DocumentNode<LiveAssetIdsQuery, LiveAssetIdsQueryVariables>;
export const AssetVersionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetVersions"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assets"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"versions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetVersionRow"}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetVersionRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetVersion"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"version"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"uploadedAt"}},{"kind":"Field","name":{"kind":"Name","value":"replacedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"Field","name":{"kind":"Name","value":"uploadedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<AssetVersionsQuery, AssetVersionsQueryVariables>;
export const ReloadAssetGalleryAssetDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ReloadAssetGalleryAsset"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assets"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}},{"kind":"Field","name":{"kind":"Name","value":"replacementUpload"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}}]}},{"kind":"Field","name":{"kind":"Name","value":"versions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetVersionRow"}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetVersionRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetVersion"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"version"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"uploadedAt"}},{"kind":"Field","name":{"kind":"Name","value":"replacedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"Field","name":{"kind":"Name","value":"uploadedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<ReloadAssetGalleryAssetQuery, ReloadAssetGalleryAssetQueryVariables>;
export const RestoreAssetVersionDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreAssetVersion"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"versionId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreAssetVersion"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVersionId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"versionId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}},{"kind":"Field","name":{"kind":"Name","value":"versions"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetVersionRow"}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetVersionRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetVersion"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"version"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"uploadedAt"}},{"kind":"Field","name":{"kind":"Name","value":"replacedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"Field","name":{"kind":"Name","value":"uploadedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<RestoreAssetVersionMutation, RestoreAssetVersionMutationVariables>;
export const AssetFolderNodesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetFolderNodes"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"folderId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetGallerySort"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"category"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetCategory"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetFolderNodes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"folderId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"pCategory"},"value":{"kind":"Variable","name":{"kind":"Name","value":"category"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryItem"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}}]}}]}}]} as unknown as DocumentNode<AssetFolderNodesQuery, AssetFolderNodesQueryVariables>;
export const AssetSearchNodesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetSearchNodes"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetGallerySort"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"category"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetCategory"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetSearchNodes"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"pCategory"},"value":{"kind":"Variable","name":{"kind":"Name","value":"category"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryItem"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}}]}}]}}]} as unknown as DocumentNode<AssetSearchNodesQuery, AssetSearchNodesQueryVariables>;
export const UpdateAssetMetadataDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateAssetMetadata"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"altText"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tags"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"customMetadata"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"caption"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"watermark"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"watermarkPosition"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetAnchor"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateAssetMetadata"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pAssetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRevision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pAltText"},"value":{"kind":"Variable","name":{"kind":"Name","value":"altText"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTags"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tags"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pCustomMetadata"},"value":{"kind":"Variable","name":{"kind":"Name","value":"customMetadata"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pCaption"},"value":{"kind":"Variable","name":{"kind":"Name","value":"caption"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pWatermark"},"value":{"kind":"Variable","name":{"kind":"Name","value":"watermark"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pWatermarkPosition"},"value":{"kind":"Variable","name":{"kind":"Name","value":"watermarkPosition"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetGalleryAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetGalleryAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"category"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}},{"kind":"Field","name":{"kind":"Name","value":"sizeBytes"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"tags"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"exif"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"camera"}},{"kind":"Field","name":{"kind":"Name","value":"lens"}},{"kind":"Field","name":{"kind":"Name","value":"aperture"}},{"kind":"Field","name":{"kind":"Name","value":"exposure"}},{"kind":"Field","name":{"kind":"Name","value":"iso"}},{"kind":"Field","name":{"kind":"Name","value":"focalLength"}},{"kind":"Field","name":{"kind":"Name","value":"capturedAt"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"thumbnailUrl"}},{"kind":"Field","name":{"kind":"Name","value":"previewUrl"}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"durationSeconds"}}]}}]}}]} as unknown as DocumentNode<UpdateAssetMetadataMutation, UpdateAssetMetadataMutationVariables>;
export const AssetUploadConfigDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetUploadConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetUploadConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"acceptedTypes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"mimeType"}},{"kind":"Field","name":{"kind":"Name","value":"maxBytes"}}]}}]}}]}}]} as unknown as DocumentNode<AssetUploadConfigQuery, AssetUploadConfigQueryVariables>;
export const AssetUploadPartsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetUploadParts"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetUploadParts"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"Argument","name":{"kind":"Name","value":"uploadId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"partNumber"}},{"kind":"Field","name":{"kind":"Name","value":"size"}},{"kind":"Field","name":{"kind":"Name","value":"etag"}}]}}]}}]} as unknown as DocumentNode<AssetUploadPartsQuery, AssetUploadPartsQueryVariables>;
export const CreateAssetUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateAssetUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAssetUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAssetUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}},{"kind":"Field","name":{"kind":"Name","value":"method"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"headers"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<CreateAssetUploadMutation, CreateAssetUploadMutationVariables>;
export const CreateAssetMultipartUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateAssetMultipartUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAssetUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAssetMultipartUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}},{"kind":"Field","name":{"kind":"Name","value":"uploadId"}},{"kind":"Field","name":{"kind":"Name","value":"key"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<CreateAssetMultipartUploadMutation, CreateAssetMultipartUploadMutationVariables>;
export const CreateAssetReplacementUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateAssetReplacementUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAssetReplacementUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAssetReplacementUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}},{"kind":"Field","name":{"kind":"Name","value":"method"}},{"kind":"Field","name":{"kind":"Name","value":"url"}},{"kind":"Field","name":{"kind":"Name","value":"headers"}},{"kind":"Field","name":{"kind":"Name","value":"expiresAt"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<CreateAssetReplacementUploadMutation, CreateAssetReplacementUploadMutationVariables>;
export const CreateAssetReplacementMultipartUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateAssetReplacementMultipartUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateAssetReplacementUploadInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createAssetReplacementMultipartUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}},{"kind":"Field","name":{"kind":"Name","value":"uploadId"}},{"kind":"Field","name":{"kind":"Name","value":"key"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<CreateAssetReplacementMultipartUploadMutation, CreateAssetReplacementMultipartUploadMutationVariables>;
export const AssetPendingReplacementDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetPendingReplacement"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assets"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"replacementUpload"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}}]}}]}}]}}]}}]} as unknown as DocumentNode<AssetPendingReplacementQuery, AssetPendingReplacementQueryVariables>;
export const AssetReplacementUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetReplacementUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assets"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}}]}}]}}]}}]} as unknown as DocumentNode<AssetReplacementUploadQuery, AssetReplacementUploadQueryVariables>;
export const SignAssetPartDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SignAssetPart"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"partNumber"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"signAssetPart"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"Argument","name":{"kind":"Name","value":"uploadId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}}},{"kind":"Argument","name":{"kind":"Name","value":"partNumber"},"value":{"kind":"Variable","name":{"kind":"Name","value":"partNumber"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"url"}}]}}]}}]} as unknown as DocumentNode<SignAssetPartMutation, SignAssetPartMutationVariables>;
export const CompleteAssetMultipartUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CompleteAssetMultipartUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parts"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetUploadPartInput"}}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"completeAssetMultipartUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}},{"kind":"Argument","name":{"kind":"Name","value":"uploadId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"uploadId"}}},{"kind":"Argument","name":{"kind":"Name","value":"parts"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parts"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<CompleteAssetMultipartUploadMutation, CompleteAssetMultipartUploadMutationVariables>;
export const AbortAssetUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AbortAssetUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"abortAssetUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<AbortAssetUploadMutation, AbortAssetUploadMutationVariables>;
export const FinalizeAssetUploadDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"FinalizeAssetUpload"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"finalizeAssetUpload"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<FinalizeAssetUploadMutation, FinalizeAssetUploadMutationVariables>;
export const RetryAssetProcessingDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RetryAssetProcessing"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"retryAssetProcessing"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"assetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetUploadAsset"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetUploadAsset"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]} as unknown as DocumentNode<RetryAssetProcessingMutation, RetryAssetProcessingMutationVariables>;
export const AssetChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"AssetChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"state"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"classificationStatus"}},{"kind":"Field","name":{"kind":"Name","value":"replacesAssetId"}}]}}]}}]}}]} as unknown as DocumentNode<AssetChangedSubscription, AssetChangedSubscriptionVariables>;
export const CacheChangesSinceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CacheChangesSince"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"since"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"cacheChangesSinceList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pSince"},"value":{"kind":"Variable","name":{"kind":"Name","value":"since"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"topic"}},{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"subjectId"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSlugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSymbolId"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"itemIds"}}]}}]}}]} as unknown as DocumentNode<CacheChangesSinceQuery, CacheChangesSinceQueryVariables>;
export const CollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<CollectionItemQuery, CollectionItemQueryVariables>;
export const CollectionCountsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionCounts"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collections"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"itemCount"}}]}}]}}]}}]} as unknown as DocumentNode<CollectionCountsQuery, CollectionCountsQueryVariables>;
export const CollectionTreeNodesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionTreeNodes"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"BooleanValue","value":false}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"StringValue","value":"$tree","block":false}},{"kind":"Argument","name":{"kind":"Name","value":"pAfter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFirst"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}}]}}]}}]} as unknown as DocumentNode<CollectionTreeNodesQuery, CollectionTreeNodesQueryVariables>;
export const CollectionGridItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionGridItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withReferences"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"BooleanValue","value":false}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pAfter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFirst"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"pendingOperation"}},{"kind":"Field","name":{"kind":"Name","value":"references"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"inDraft"},"value":{"kind":"BooleanValue","value":true}}]}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferences"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}}]} as unknown as DocumentNode<CollectionGridItemsQuery, CollectionGridItemsQueryVariables>;
export const DeletedCollectionItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DeletedCollectionItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deletedCollectionItems"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}},{"kind":"Field","name":{"kind":"Name","value":"deletedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}}]} as unknown as DocumentNode<DeletedCollectionItemsQuery, DeletedCollectionItemsQueryVariables>;
export const PurgeCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"PurgeCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"purgeCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRevision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<PurgeCollectionItemMutation, PurgeCollectionItemMutationVariables>;
export const EmptyCollectionTrashDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"EmptyCollectionTrash"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"emptyCollectionTrash"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<EmptyCollectionTrashMutation, EmptyCollectionTrashMutationVariables>;
export const CollectionItemCountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionItemCount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionByName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"name"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"itemCount"}}]}}]}}]} as unknown as DocumentNode<CollectionItemCountQuery, CollectionItemCountQueryVariables>;
export const ItemReferenceOptionsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ItemReferenceOptions"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"filter"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tree"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"BooleanValue","value":false}},{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFilter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"filter"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFirst"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tree"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}}]}}]}}]}}]} as unknown as DocumentNode<ItemReferenceOptionsQuery, ItemReferenceOptionsQueryVariables>;
export const CollectionItemHistoryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionItemHistory"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"itemId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"itemId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"histories"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"ListValue","values":[{"kind":"EnumValue","value":"CREATED_AT_DESC"},{"kind":"EnumValue","value":"ROW_ID_DESC"}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"CollectionItemHistoryRow"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"CollectionItemHistoryRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItemHistory"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<CollectionItemHistoryQuery, CollectionItemHistoryQueryVariables>;
export const CollectionItemHistoryDiffDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionItemHistoryDiff"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemHistory"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"data"}},{"kind":"Field","name":{"kind":"Name","value":"previous"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"data"}}]}}]}}]}}]} as unknown as DocumentNode<CollectionItemHistoryDiffQuery, CollectionItemHistoryDiffQueryVariables>;
export const CollectionItemHistoryDataDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CollectionItemHistoryData"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemHistory"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"data"}}]}}]}}]} as unknown as DocumentNode<CollectionItemHistoryDataQuery, CollectionItemHistoryDataQueryVariables>;
export const FetchDocumentTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDocumentTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentTrees"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"WorkspaceBreadcrumbDocument"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"defaultVariant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"WorkspaceBreadcrumbDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchDocumentTreeNodeQuery, FetchDocumentTreeNodeQueryVariables>;
export const FetchSubtreeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchSubtree"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"subtree"},"name":{"kind":"Name","value":"fetchSubtree"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pRootId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchSubtreeQuery, FetchSubtreeQueryVariables>;
export const AddTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"type"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTreeNodeType"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"type"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddTreeNodeMutation, AddTreeNodeMutationVariables>;
export const MoveTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MoveTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<MoveTreeNodeMutation, MoveTreeNodeMutationVariables>;
export const ReorderTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}}]}}]}}]}}]} as unknown as DocumentNode<ReorderTreeNodeMutation, ReorderTreeNodeMutationVariables>;
export const DeleteTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteTreeNodeMutation, DeleteTreeNodeMutationVariables>;
export const CreatePageDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreatePage"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreatePageInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"createPage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<CreatePageMutation, CreatePageMutationVariables>;
export const RenameTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RenameTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameTreeNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<RenameTreeNodeMutation, RenameTreeNodeMutationVariables>;
export const AddFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddFolderMutation, AddFolderMutationVariables>;
export const DocumentTreeChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"row"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DocumentTreeChangedSubscription, DocumentTreeChangedSubscriptionVariables>;
export const UpdateTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"icon"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pIcon"},"value":{"kind":"Variable","name":{"kind":"Name","value":"icon"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<UpdateTreeNodeMutation, UpdateTreeNodeMutationVariables>;
export const DuplicateTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DuplicateTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"duplicateTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DuplicateTreeNodeMutation, DuplicateTreeNodeMutationVariables>;
export const FetchDocumentVariantsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDocumentVariants"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariants"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"documentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<FetchDocumentVariantsQuery, FetchDocumentVariantsQueryVariables>;
export const CreateDocumentVariantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateDocumentVariant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createDocumentVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDisplayName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pStartAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pEndAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<CreateDocumentVariantMutation, CreateDocumentVariantMutationVariables>;
export const UpdateDocumentVariantSettingsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateDocumentVariantSettings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clearStart"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"clearEnd"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateDocumentVariantSettings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDisplayName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"displayName"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pStartAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"startAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pEndAt"},"value":{"kind":"Variable","name":{"kind":"Name","value":"endAt"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pClearStart"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clearStart"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pClearEnd"},"value":{"kind":"Variable","name":{"kind":"Name","value":"clearEnd"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<UpdateDocumentVariantSettingsMutation, UpdateDocumentVariantSettingsMutationVariables>;
export const DeleteDocumentVariantDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteDocumentVariant"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteDocumentVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"clientMutationId"}}]}}]}}]} as unknown as DocumentNode<DeleteDocumentVariantMutation, DeleteDocumentVariantMutationVariables>;
export const QueueVariantUnpublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"QueueVariantUnpublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueVariantUnpublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<QueueVariantUnpublishMutation, QueueVariantUnpublishMutationVariables>;
export const QueueVariantPublishContentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"QueueVariantPublishContent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueVariantPublishContent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<QueueVariantPublishContentMutation, QueueVariantPublishContentMutationVariables>;
export const DocumentVariantChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentVariantChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariantChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSlugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSymbolId"}}]}}]}}]}}]} as unknown as DocumentNode<DocumentVariantChangedSubscription, DocumentVariantChangedSubscriptionVariables>;
export const DocumentMetaChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentMetaChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentMetaChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"type"}}]}}]}}]} as unknown as DocumentNode<DocumentMetaChangedSubscription, DocumentMetaChangedSubscriptionVariables>;
export const ContentPublishingAssetsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentPublishingAssets"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"assetIds"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"variantsPublishingAssets"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pAssetIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetIds"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSlugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"affectedSymbolId"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionsPublishingAssets"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pAssetIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"assetIds"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}}]}}]} as unknown as DocumentNode<ContentPublishingAssetsQuery, ContentPublishingAssetsQueryVariables>;
export const DocumentVariantChangedForDocumentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentVariantChangedForDocument"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariantChangedForDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"documentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentVariant"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"status"}}]}}]} as unknown as DocumentNode<DocumentVariantChangedForDocumentSubscription, DocumentVariantChangedForDocumentSubscriptionVariables>;
export const SyncContentIndexSpecDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SyncContentIndexSpec"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"spec"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"syncContentIndexSpec"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"spec"},"value":{"kind":"Variable","name":{"kind":"Name","value":"spec"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"changed"}}]}}]}}]} as unknown as DocumentNode<SyncContentIndexSpecMutation, SyncContentIndexSpecMutationVariables>;
export const FetchPreviewSnapshotDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchPreviewSnapshot"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"context"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariantContextInput"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"published"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishedSymbols"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"context"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}},{"kind":"Argument","name":{"kind":"Name","value":"publishedSymbols"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishedSymbols"}}}]}]}}]}}]} as unknown as DocumentNode<FetchPreviewSnapshotQuery, FetchPreviewSnapshotQueryVariables>;
export const DraftPublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DraftPublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"draftPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishSummary"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"status"},"value":{"kind":"EnumValue","value":"pending"}}]}},{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"EnumValue","value":"PRIMARY_KEY_ASC"}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"totalCount"}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishOp"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishSummary"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishOp"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperation"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"operation"}},{"kind":"Field","name":{"kind":"Name","value":"targetId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationAdd"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"addedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"addedSlug"},"name":{"kind":"Name","value":"slug"}},{"kind":"Field","alias":{"kind":"Name","value":"addedNodeType"},"name":{"kind":"Name","value":"nodeType"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationMove"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newParentId"}},{"kind":"Field","name":{"kind":"Name","value":"newOrderIndex"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationRenameSlug"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"newSlug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUpdateMetadata"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","alias":{"kind":"Name","value":"updatedName"},"name":{"kind":"Name","value":"name"}},{"kind":"Field","alias":{"kind":"Name","value":"updatedType"},"name":{"kind":"Name","value":"type"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationDelete"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"deletedNode"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationPublishContent"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOperationUnpublish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"collectionName"}},{"kind":"Field","name":{"kind":"Name","value":"itemTitle"}},{"kind":"Field","name":{"kind":"Name","value":"documentSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"symbolSource"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolFolder"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]}}]} as unknown as DocumentNode<DraftPublishQuery, DraftPublishQueryVariables>;
export const PendingVariantOpDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"PendingVariantOp"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"operation"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"PublishOpKind"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"draftPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"publishOperations"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"targetId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"operation"},"value":{"kind":"Variable","name":{"kind":"Name","value":"operation"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"status"},"value":{"kind":"EnumValue","value":"pending"}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]}}]} as unknown as DocumentNode<PendingVariantOpQuery, PendingVariantOpQueryVariables>;
export const SubmitPublishUiDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"SubmitPublishUI"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"opIds"}},"type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"excludeOpIds"}},"type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"comment"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"submitPublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pPublishId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOpIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"opIds"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pExcludeOpIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"excludeOpIds"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pComment"},"value":{"kind":"Variable","name":{"kind":"Name","value":"comment"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"PublishSummary"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"PublishSummary"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Publish"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"comment"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}},{"kind":"Field","name":{"kind":"Name","value":"appliedAt"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<SubmitPublishUiMutation, SubmitPublishUiMutationVariables>;
export const LatestSubmittedPublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"LatestSubmittedPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"latestSubmittedPublish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}}]}}]}}]} as unknown as DocumentNode<LatestSubmittedPublishQuery, LatestSubmittedPublishQueryVariables>;
export const PublishChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"PublishChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"publish"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"errorReason"}},{"kind":"Field","name":{"kind":"Name","value":"submittedAt"}}]}}]}}]}}]} as unknown as DocumentNode<PublishChangedSubscription, PublishChangedSubscriptionVariables>;
export const PublishesFinishedSinceDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"PublishesFinishedSince"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"since"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Datetime"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishesFinishedSinceList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pSince"},"value":{"kind":"Variable","name":{"kind":"Name","value":"since"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]} as unknown as DocumentNode<PublishesFinishedSinceQuery, PublishesFinishedSinceQueryVariables>;
export const PublishOperationChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"PublishOperationChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishOperationChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"affectsVariantOps"}},{"kind":"Field","name":{"kind":"Name","value":"affectedCollection"}}]}}]}}]} as unknown as DocumentNode<PublishOperationChangedSubscription, PublishOperationChangedSubscriptionVariables>;
export const HydratePublishDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"HydratePublish"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"affectedTargets"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"subtreeSlugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"variantIds"}},{"kind":"Field","name":{"kind":"Name","value":"symbolIds"}},{"kind":"Field","name":{"kind":"Name","value":"symbolSlugPaths"}},{"kind":"Field","name":{"kind":"Name","value":"collectionNames"}},{"kind":"Field","name":{"kind":"Name","value":"collectionItemIds"}},{"kind":"Field","name":{"kind":"Name","value":"bulkCollectionNames"}},{"kind":"Field","name":{"kind":"Name","value":"documentsChanged"}}]}}]}}]}}]} as unknown as DocumentNode<HydratePublishQuery, HydratePublishQueryVariables>;
export const NodeUsagesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"NodeUsages"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeIds"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"danglingOnly"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"treeNodeUsages"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pNodeIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeIds"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDanglingOnly"},"value":{"kind":"Variable","name":{"kind":"Name","value":"danglingOnly"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageReference"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageReference"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ContentRef"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"inDraft"}},{"kind":"Field","name":{"kind":"Name","value":"inPublished"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"sourceItem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}},{"kind":"Field","name":{"kind":"Name","value":"deletedName"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}},{"kind":"Field","name":{"kind":"Name","value":"deletedName"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}}]}}]}}]} as unknown as DocumentNode<NodeUsagesQuery, NodeUsagesQueryVariables>;
export const ItemUsagesDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ItemUsages"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"itemIds"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemUsages"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pItemIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"itemIds"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageReference"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageReference"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ContentRef"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"inDraft"}},{"kind":"Field","name":{"kind":"Name","value":"inPublished"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"sourceItem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}},{"kind":"Field","name":{"kind":"Name","value":"deletedName"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}},{"kind":"Field","name":{"kind":"Name","value":"deletedName"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}}]}}]}}]} as unknown as DocumentNode<ItemUsagesQuery, ItemUsagesQueryVariables>;
export const PublishReferenceWarningsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"PublishReferenceWarnings"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"opIds"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"excludeOpIds"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"publishReferenceWarnings"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublishId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"publishId"}}},{"kind":"Argument","name":{"kind":"Name","value":"pOpIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"opIds"}}},{"kind":"Argument","name":{"kind":"Name","value":"pExcludeOpIds"},"value":{"kind":"Variable","name":{"kind":"Name","value":"excludeOpIds"}}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageReference"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageDocument"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Document"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"location"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"nodeRowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftTitle"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"UsageReference"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ContentRef"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"inDraft"}},{"kind":"Field","name":{"kind":"Name","value":"inPublished"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}}]}}]}},{"kind":"Field","name":{"kind":"Name","value":"sourceItem"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"AssetReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"asset"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"originalFilename"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}},{"kind":"Field","name":{"kind":"Name","value":"deletedName"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentLinkReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageDocument"}},{"kind":"Field","name":{"kind":"Name","value":"deletedName"}}]}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ItemReference"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"UsageItem"}}]}}]}}]}}]} as unknown as DocumentNode<PublishReferenceWarningsQuery, PublishReferenceWarningsQueryVariables>;
export const AssetDeliveryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetDelivery"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"requests"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"AssetDeliveryRequest"}}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"image"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"ImageDeliveryInput"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetDelivery"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"requests"},"value":{"kind":"Variable","name":{"kind":"Name","value":"requests"}}},{"kind":"Argument","name":{"kind":"Name","value":"image"},"value":{"kind":"Variable","name":{"kind":"Name","value":"image"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}},{"kind":"Field","name":{"kind":"Name","value":"mimeType"}},{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}},{"kind":"Field","name":{"kind":"Name","value":"src"}},{"kind":"Field","name":{"kind":"Name","value":"sources"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"url"}}]}},{"kind":"Field","name":{"kind":"Name","value":"downloadUrl"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"transform"}}]}}]}}]} as unknown as DocumentNode<AssetDeliveryQuery, AssetDeliveryQueryVariables>;
export const OrphanedDocumentsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"OrphanedDocuments"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"trees"}},"type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"TreeKind"}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"orphanedDocuments"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"pTrees"},"value":{"kind":"Variable","name":{"kind":"Name","value":"trees"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"OrphanedDocumentRow"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"OrphanedDocumentRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"OrphanedDocument"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeId"}},{"kind":"Field","name":{"kind":"Name","value":"parentNodeId"}},{"kind":"Field","name":{"kind":"Name","value":"baselineVariantId"}},{"kind":"Field","name":{"kind":"Name","value":"deletedAt"}},{"kind":"Field","name":{"kind":"Name","value":"lastKnownName"}},{"kind":"Field","name":{"kind":"Name","value":"lastKnownSlugPath"}},{"kind":"Field","name":{"kind":"Name","value":"tree"}},{"kind":"Field","name":{"kind":"Name","value":"wasPublished"}},{"kind":"Field","name":{"kind":"Name","value":"sourceKind"}},{"kind":"Field","name":{"kind":"Name","value":"sourceOpId"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"isLive"}},{"kind":"Field","name":{"kind":"Name","value":"deletedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}}]}}]} as unknown as DocumentNode<OrphanedDocumentsQuery, OrphanedDocumentsQueryVariables>;
export const DocumentPublishHistoryDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DocumentPublishHistory"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Cursor"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"condition"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentPublishHistoryCondition"}},"defaultValue":{"kind":"ObjectValue","fields":[]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"document"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentPublishHistories"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}},{"kind":"Argument","name":{"kind":"Name","value":"after"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"Variable","name":{"kind":"Name","value":"condition"}}},{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"ListValue","values":[{"kind":"EnumValue","value":"CREATED_AT_DESC"}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentPublishHistoryRow"}}]}},{"kind":"Field","name":{"kind":"Name","value":"pageInfo"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"hasNextPage"}},{"kind":"Field","name":{"kind":"Name","value":"endCursor"}}]}},{"kind":"Field","name":{"kind":"Name","value":"totalCount"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentPublishHistoryRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentPublishHistory"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"variantId"}},{"kind":"Field","name":{"kind":"Name","value":"publishId"}},{"kind":"Field","name":{"kind":"Name","value":"action"}},{"kind":"Field","name":{"kind":"Name","value":"publishedByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdByUser"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"image"}},{"kind":"Field","name":{"kind":"Name","value":"kind"}}]}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}}]}}]} as unknown as DocumentNode<DocumentPublishHistoryQuery, DocumentPublishHistoryQueryVariables>;
export const DocumentPublishHistoryDiffDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"DocumentPublishHistoryDiff"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentPublishHistory"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"content"}},{"kind":"Field","name":{"kind":"Name","value":"metadata"}},{"kind":"Field","name":{"kind":"Name","value":"previous"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"content"}},{"kind":"Field","name":{"kind":"Name","value":"metadata"}}]}}]}}]}}]} as unknown as DocumentNode<DocumentPublishHistoryDiffQuery, DocumentPublishHistoryDiffQueryVariables>;
export const RestoreDeletedTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDeletedTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newName"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"DocumentTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"DocumentTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<RestoreDeletedTreeNodeMutation, RestoreDeletedTreeNodeMutationVariables>;
export const RestoreDeletedSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDeletedSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newName"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}}]}}]}}]} as unknown as DocumentNode<RestoreDeletedSymbolNodeMutation, RestoreDeletedSymbolNodeMutationVariables>;
export const RestoreDeletedTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDeletedTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newName"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}}]}}]}}]} as unknown as DocumentNode<RestoreDeletedTemplateNodeMutation, RestoreDeletedTemplateNodeMutationVariables>;
export const RestoreDeletedAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDeletedAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newName"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDeletedAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"targetParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newSlug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"restoreToRoot"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newName"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}}]}}]}}]}}]} as unknown as DocumentNode<RestoreDeletedAssetNodeMutation, RestoreDeletedAssetNodeMutationVariables>;
export const PurgeDeletedTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"PurgeDeletedTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"purgeDeletedTreeNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<PurgeDeletedTreeNodeMutation, PurgeDeletedTreeNodeMutationVariables>;
export const EmptyDocumentTrashDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"EmptyDocumentTrash"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"emptyDocumentTrash"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<EmptyDocumentTrashMutation, EmptyDocumentTrashMutationVariables>;
export const PurgeDeletedSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"PurgeDeletedSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"purgeDeletedSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<PurgeDeletedSymbolNodeMutation, PurgeDeletedSymbolNodeMutationVariables>;
export const EmptySymbolTrashDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"EmptySymbolTrash"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"emptySymbolTrash"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<EmptySymbolTrashMutation, EmptySymbolTrashMutationVariables>;
export const PurgeDeletedTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"PurgeDeletedTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"purgeDeletedTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<PurgeDeletedTemplateNodeMutation, PurgeDeletedTemplateNodeMutationVariables>;
export const EmptyTemplateTrashDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"EmptyTemplateTrash"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"emptyTemplateTrash"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<EmptyTemplateTrashMutation, EmptyTemplateTrashMutationVariables>;
export const PurgeDeletedAssetNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"PurgeDeletedAssetNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"purgeDeletedAssetNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<PurgeDeletedAssetNodeMutation, PurgeDeletedAssetNodeMutationVariables>;
export const EmptyAssetTrashDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"EmptyAssetTrash"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"emptyAssetTrash"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<EmptyAssetTrashMutation, EmptyAssetTrashMutationVariables>;
export const RestoreDocumentContentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RestoreDocumentContent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"restoreDocumentContent"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pHistoryId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"historyId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pVariantId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"variantId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]}}]} as unknown as DocumentNode<RestoreDocumentContentMutation, RestoreDocumentContentMutationVariables>;
export const DocumentContentRestoredDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"DocumentContentRestored"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentContentRestored"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"documentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]} as unknown as DocumentNode<DocumentContentRestoredSubscription, DocumentContentRestoredSubscriptionVariables>;
export const FetchPublishedPageBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchPublishedPageBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"context"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariantContextInput"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvePublishedPage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"context"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"context"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}}]},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pContext"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}},{"kind":"Field","alias":{"kind":"Name","value":"metadata"},"name":{"kind":"Name","value":"publishedMetadata"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]} as unknown as DocumentNode<FetchPublishedPageBySlugQuery, FetchPublishedPageBySlugQueryVariables>;
export const FetchDraftPageBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDraftPageBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"context"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariantContextInput"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvePage"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"PageNode"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"context"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"BooleanValue","value":false}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"context"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"BooleanValue","value":false}}]},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pContext"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"BooleanValue","value":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}},{"kind":"Field","alias":{"kind":"Name","value":"metadata"},"name":{"kind":"Name","value":"draftMetadata"}}]}},{"kind":"Field","name":{"kind":"Name","value":"documentVariants"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"ListValue","values":[{"kind":"EnumValue","value":"ORDER_INDEX_ASC"}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}}]}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]} as unknown as DocumentNode<FetchDraftPageBySlugQuery, FetchDraftPageBySlugQueryVariables>;
export const FetchPublishedSymbolBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchPublishedSymbolBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"context"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariantContextInput"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvePublishedSymbol"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"context"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"context"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}}]},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pContext"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}},{"kind":"Field","alias":{"kind":"Name","value":"metadata"},"name":{"kind":"Name","value":"publishedMetadata"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]} as unknown as DocumentNode<FetchPublishedSymbolBySlugQuery, FetchPublishedSymbolBySlugQueryVariables>;
export const FetchDraftSymbolBySlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchDraftSymbolBySlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"context"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariantContextInput"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolveSymbol"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"slugPath"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slugPath"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"__typename"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"context"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"BooleanValue","value":false}}]},{"kind":"Field","name":{"kind":"Name","value":"inlinedSymbolIds"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"context"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"BooleanValue","value":false}}]},{"kind":"Field","name":{"kind":"Name","value":"document"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"resolvedVariant"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pContext"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"BooleanValue","value":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"FetchedVariant"}},{"kind":"Field","alias":{"kind":"Name","value":"metadata"},"name":{"kind":"Name","value":"draftMetadata"}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"FetchedVariant"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariant"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]} as unknown as DocumentNode<FetchDraftSymbolBySlugQuery, FetchDraftSymbolBySlugQueryVariables>;
export const FetchSymbolTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchSymbolTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"symbolTrees"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"defaultVariant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchSymbolTreeNodeQuery, FetchSymbolTreeNodeQueryVariables>;
export const FetchSymbolSubtreeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchSymbolSubtree"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"subtree"},"name":{"kind":"Name","value":"fetchSymbolSubtree"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pRootId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchSymbolSubtreeQuery, FetchSymbolSubtreeQueryVariables>;
export const AddSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTreeNodeType"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddSymbolNodeMutation, AddSymbolNodeMutationVariables>;
export const AddSymbolFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddSymbolFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddSymbolFolderMutation, AddSymbolFolderMutationVariables>;
export const MoveSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MoveSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<MoveSymbolNodeMutation, MoveSymbolNodeMutationVariables>;
export const ReorderSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}}]}}]}}]}}]} as unknown as DocumentNode<ReorderSymbolNodeMutation, ReorderSymbolNodeMutationVariables>;
export const DeleteSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteSymbolNodeMutation, DeleteSymbolNodeMutationVariables>;
export const RenameSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RenameSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameSymbolNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<RenameSymbolNodeMutation, RenameSymbolNodeMutationVariables>;
export const SymbolTreeChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"SymbolTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"symbolTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"row"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<SymbolTreeChangedSubscription, SymbolTreeChangedSubscriptionVariables>;
export const CreateSymbolDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateSymbol"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateSymbolInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"createSymbol"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<CreateSymbolMutation, CreateSymbolMutationVariables>;
export const CreateSymbolFromContentDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateSymbolFromContent"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"symbolId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Base64EncodedBinary"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"createSymbolWithDocument"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pSymbolId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"symbolId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<CreateSymbolFromContentMutation, CreateSymbolFromContentMutationVariables>;
export const UpdateSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"icon"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pIcon"},"value":{"kind":"Variable","name":{"kind":"Name","value":"icon"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<UpdateSymbolNodeMutation, UpdateSymbolNodeMutationVariables>;
export const DuplicateSymbolNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DuplicateSymbolNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"duplicateSymbolNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"SymbolTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"SymbolTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"SymbolTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Symbol"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DuplicateSymbolNodeMutation, DuplicateSymbolNodeMutationVariables>;
export const FetchTemplateTreeNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchTemplateTreeNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"templateTrees"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"rowId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchTemplateTreeNodeQuery, FetchTemplateTreeNodeQueryVariables>;
export const FetchTemplateSubtreeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"FetchTemplateSubtree"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"subtree"},"name":{"kind":"Name","value":"fetchTemplateSubtree"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pRootId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rootId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<FetchTemplateSubtreeQuery, FetchTemplateSubtreeQueryVariables>;
export const AddTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTreeNodeType"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pDocumentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeType"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddTemplateNodeMutation, AddTemplateNodeMutationVariables>;
export const AddTemplateFolderDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"AddTemplateFolder"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"addTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeType"},"value":{"kind":"EnumValue","value":"folder"}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<AddTemplateFolderMutation, AddTemplateFolderMutationVariables>;
export const MoveTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"MoveTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"moveTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newParentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<MoveTemplateNodeMutation, MoveTemplateNodeMutationVariables>;
export const ReorderTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ReorderTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"reorderTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"newOrderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}}]}}]}}]}}]} as unknown as DocumentNode<ReorderTemplateNodeMutation, ReorderTemplateNodeMutationVariables>;
export const DeleteTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DeleteTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"deleteTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"nodeId"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"}}]}}]}}]} as unknown as DocumentNode<DeleteTemplateNodeMutation, DeleteTemplateNodeMutationVariables>;
export const RenameTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"RenameTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"renameTemplateNodeName"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pNewName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<RenameTemplateNodeMutation, RenameTemplateNodeMutationVariables>;
export const TemplateTreeChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"TemplateTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"templateTreeChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"row"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<TemplateTreeChangedSubscription, TemplateTreeChangedSubscriptionVariables>;
export const CreateTemplateDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"CreateTemplate"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"input"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CreateTemplateInput"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"created"},"name":{"kind":"Name","value":"createTemplate"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"Variable","name":{"kind":"Name","value":"input"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"documentId"}},{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<CreateTemplateMutation, CreateTemplateMutationVariables>;
export const UpdateTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"UpdateTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"name"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"icon"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"updateTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pName"},"value":{"kind":"Variable","name":{"kind":"Name","value":"name"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pIcon"},"value":{"kind":"Variable","name":{"kind":"Name","value":"icon"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<UpdateTemplateNodeMutation, UpdateTemplateNodeMutationVariables>;
export const DuplicateTemplateNodeDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"DuplicateTemplateNode"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"duplicateTemplateNode"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pNodeId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"rowId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"TemplateTreeRow"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"TemplateTreeRow"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"TemplateTree"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"parentId"}},{"kind":"Field","name":{"kind":"Name","value":"slug"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"sortPath"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"nodeType"}},{"kind":"Field","name":{"kind":"Name","value":"icon"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Template"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentId"}}]}}]}}]} as unknown as DocumentNode<DuplicateTemplateNodeMutation, DuplicateTemplateNodeMutationVariables>;
export const TemplateDraftDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"TemplateDraft"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentVariants"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"condition"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"documentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"documentId"}}}]}},{"kind":"Argument","name":{"kind":"Name","value":"orderBy"},"value":{"kind":"ListValue","values":[{"kind":"EnumValue","value":"ORDER_INDEX_ASC"}]}},{"kind":"Argument","name":{"kind":"Name","value":"first"},"value":{"kind":"IntValue","value":"1"}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"nodes"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"draftMetadata"}}]}}]}}]}}]} as unknown as DocumentNode<TemplateDraftQuery, TemplateDraftQueryVariables>;
export const CheckTreeSlugDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"CheckTreeSlug"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"tree"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"TreeKind"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"slug"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"checkTreeSlug"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pTree"},"value":{"kind":"Variable","name":{"kind":"Name","value":"tree"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSlug"},"value":{"kind":"Variable","name":{"kind":"Name","value":"slug"}}},{"kind":"Argument","name":{"kind":"Name","value":"pParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"problem"}},{"kind":"Field","name":{"kind":"Name","value":"holderName"}}]}}]}}]} as unknown as DocumentNode<CheckTreeSlugQuery, CheckTreeSlugQueryVariables>;
export const ContentCollectionItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentCollectionItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"published"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"filter"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"sort"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"desc"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"after"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"offset"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"first"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"fields"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"expand"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"referencedBy"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionReferrersRead"}}}}},"defaultValue":{"kind":"ListValue","values":[]}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedBy"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFilter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"filter"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSort"},"value":{"kind":"Variable","name":{"kind":"Name","value":"sort"}}},{"kind":"Argument","name":{"kind":"Name","value":"pDesc"},"value":{"kind":"Variable","name":{"kind":"Name","value":"desc"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pAfter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"after"}}},{"kind":"Argument","name":{"kind":"Name","value":"pOffset"},"value":{"kind":"Variable","name":{"kind":"Name","value":"offset"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFirst"},"value":{"kind":"Variable","name":{"kind":"Name","value":"first"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionPageItem"}},{"kind":"Field","name":{"kind":"Name","value":"referencedBy"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"reads"},"value":{"kind":"Variable","name":{"kind":"Name","value":"referencedBy"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedBy"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"referrers"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionReferrer"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemRead"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionPageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"Field","name":{"kind":"Name","value":"referencedItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pExpand"},"value":{"kind":"Variable","name":{"kind":"Name","value":"expand"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionReferrer"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionReferrer"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"item"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"Field","name":{"kind":"Name","value":"data"}}]}}]} as unknown as DocumentNode<ContentCollectionItemsQuery, ContentCollectionItemsQueryVariables>;
export const ContentCollectionItemsBatchDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentCollectionItemsBatch"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"queries"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItemsRead"}}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"published"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"fields"}},"type":{"kind":"ListType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"expand"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":false}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsBatch"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"queries"},"value":{"kind":"Variable","name":{"kind":"Name","value":"queries"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionPageItem"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemRead"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionPageItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"liveData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"draftData"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pFields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"skip"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]},{"kind":"Field","name":{"kind":"Name","value":"orderKey"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"treePath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]},{"kind":"Field","name":{"kind":"Name","value":"slugPath"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}]}]}},{"kind":"Field","name":{"kind":"Name","value":"referencedItemsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pExpand"},"value":{"kind":"Variable","name":{"kind":"Name","value":"expand"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withExpand"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"withReferencedAncestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemRead"}}]}}]}}]}}]} as unknown as DocumentNode<ContentCollectionItemsBatchQuery, ContentCollectionItemsBatchQueryVariables>;
export const ContentCollectionItemsCountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentCollectionItemsCount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"published"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"filter"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"search"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"cap"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionItemsCount"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFilter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"filter"}}},{"kind":"Argument","name":{"kind":"Name","value":"pSearch"},"value":{"kind":"Variable","name":{"kind":"Name","value":"search"}}},{"kind":"Argument","name":{"kind":"Name","value":"pCap"},"value":{"kind":"Variable","name":{"kind":"Name","value":"cap"}}}]}]}}]} as unknown as DocumentNode<ContentCollectionItemsCountQuery, ContentCollectionItemsCountQueryVariables>;
export const ContentCreateCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentCreateCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"read"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":true}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"createCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pCollection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"read"}}}]}]}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentCreateCollectionItemMutation, ContentCreateCollectionItemMutationVariables>;
export const ContentUpdateCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentUpdateCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"read"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":true}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"updateCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRevision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"read"}}}]}]}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentUpdateCollectionItemMutation, ContentUpdateCollectionItemMutationVariables>;
export const ContentDeleteCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentDeleteCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"read"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":true}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"deleteCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRevision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"read"}}}]}]}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentDeleteCollectionItemMutation, ContentDeleteCollectionItemMutationVariables>;
export const ContentRestoreCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentRestoreCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"toRoot"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}},"defaultValue":{"kind":"BooleanValue","value":false}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"read"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":true}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"restoreCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRevision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pData"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pTargetParentId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"parentId"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pRestoreToRoot"},"value":{"kind":"Variable","name":{"kind":"Name","value":"toRoot"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"read"}}}]}]}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentRestoreCollectionItemMutation, ContentRestoreCollectionItemMutationVariables>;
export const ContentMoveCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentMoveCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"read"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":true}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"moveCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"pOrderIndex"},"value":{"kind":"Variable","name":{"kind":"Name","value":"orderIndex"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"read"}}}]}]}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentMoveCollectionItemMutation, ContentMoveCollectionItemMutationVariables>;
export const ContentPublishCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentPublishCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueCollectionItemPublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<ContentPublishCollectionItemMutation, ContentPublishCollectionItemMutationVariables>;
export const ContentUnpublishCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentUnpublishCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"queueCollectionItemUnpublish"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"pId"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"result"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}}]}}]}}]}}]} as unknown as DocumentNode<ContentUnpublishCollectionItemMutation, ContentUnpublishCollectionItemMutationVariables>;
export const ContentPatchCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentPatchCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"id"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"fields"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"revision"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"read"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":true}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"patchCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"collection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"id"},"value":{"kind":"Variable","name":{"kind":"Name","value":"id"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"fields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"revision"},"value":{"kind":"Variable","name":{"kind":"Name","value":"revision"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"result"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"read"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentPatchCollectionItemMutation, ContentPatchCollectionItemMutationVariables>;
export const ContentUpsertCollectionItemDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentUpsertCollectionItem"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"key"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"data"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"fields"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"read"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}},"defaultValue":{"kind":"BooleanValue","value":true}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","alias":{"kind":"Name","value":"item"},"name":{"kind":"Name","value":"upsertCollectionItem"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"collection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"key"},"value":{"kind":"Variable","name":{"kind":"Name","value":"key"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"data"},"value":{"kind":"Variable","name":{"kind":"Name","value":"data"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"fields"},"value":{"kind":"Variable","name":{"kind":"Name","value":"fields"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"id"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"created"}},{"kind":"Field","name":{"kind":"Name","value":"result"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"read"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItemDraft"}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"revision"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"orderIndex"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentCollectionItemDraft"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"CollectionItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentCollectionItem"}},{"kind":"Field","name":{"kind":"Name","value":"draftData"}},{"kind":"Field","name":{"kind":"Name","value":"orderKey"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}}]}}]} as unknown as DocumentNode<ContentUpsertCollectionItemMutation, ContentUpsertCollectionItemMutationVariables>;
export const ContentImportCollectionItemsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"mutation","name":{"kind":"Name","value":"ContentImportCollectionItems"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"collection"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"items"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"upsert"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"String"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"importCollectionItems"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"input"},"value":{"kind":"ObjectValue","fields":[{"kind":"ObjectField","name":{"kind":"Name","value":"collection"},"value":{"kind":"Variable","name":{"kind":"Name","value":"collection"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"items"},"value":{"kind":"Variable","name":{"kind":"Name","value":"items"}}},{"kind":"ObjectField","name":{"kind":"Name","value":"upsert"},"value":{"kind":"Variable","name":{"kind":"Name","value":"upsert"}}}]}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"ids"}},{"kind":"Field","name":{"kind":"Name","value":"created"}},{"kind":"Field","name":{"kind":"Name","value":"updated"}},{"kind":"Field","name":{"kind":"Name","value":"unchanged"}}]}}]}}]} as unknown as DocumentNode<ContentImportCollectionItemsMutation, ContentImportCollectionItemsMutationVariables>;
export const ContentCollectionChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"ContentCollectionChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"collectionChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"collection"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"name"}}]}},{"kind":"Field","name":{"kind":"Name","value":"itemIds"}}]}}]}}]} as unknown as DocumentNode<ContentCollectionChangedSubscription, ContentCollectionChangedSubscriptionVariables>;
export const ContentDocumentItemsBatchDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentDocumentItemsBatch"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"queries"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentItemsRead"}}}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"published"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"ancestors"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentItemsBatch"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"queries"},"value":{"kind":"Variable","name":{"kind":"Name","value":"queries"}}},{"kind":"Argument","name":{"kind":"Name","value":"published"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"items"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentDocumentItem"}},{"kind":"Field","name":{"kind":"Name","value":"ancestorsList"},"directives":[{"kind":"Directive","name":{"kind":"Name","value":"include"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"if"},"value":{"kind":"Variable","name":{"kind":"Name","value":"ancestors"}}}]}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"ContentDocumentItem"}}]}}]}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"ContentDocumentItem"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentItem"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"type"}},{"kind":"Field","name":{"kind":"Name","value":"name"}},{"kind":"Field","name":{"kind":"Name","value":"slugPath"}},{"kind":"Field","name":{"kind":"Name","value":"treePath"}},{"kind":"Field","name":{"kind":"Name","value":"status"}},{"kind":"Field","name":{"kind":"Name","value":"data"}},{"kind":"Field","name":{"kind":"Name","value":"publishedAt"}},{"kind":"Field","name":{"kind":"Name","value":"createdAt"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"Field","name":{"kind":"Name","value":"variant"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"displayName"}},{"kind":"Field","name":{"kind":"Name","value":"startAt"}},{"kind":"Field","name":{"kind":"Name","value":"endAt"}}]}}]}}]} as unknown as DocumentNode<ContentDocumentItemsBatchQuery, ContentDocumentItemsBatchQueryVariables>;
export const ContentDocumentItemsCountDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"ContentDocumentItemsCount"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"published"}},"type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"Boolean"}}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"context"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"DocumentVariantContextInput"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"filter"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"JSON"}}},{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"cap"}},"type":{"kind":"NamedType","name":{"kind":"Name","value":"Int"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentItemsCount"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"pPublished"},"value":{"kind":"Variable","name":{"kind":"Name","value":"published"}}},{"kind":"Argument","name":{"kind":"Name","value":"pContext"},"value":{"kind":"Variable","name":{"kind":"Name","value":"context"}}},{"kind":"Argument","name":{"kind":"Name","value":"pFilter"},"value":{"kind":"Variable","name":{"kind":"Name","value":"filter"}}},{"kind":"Argument","name":{"kind":"Name","value":"pCap"},"value":{"kind":"Variable","name":{"kind":"Name","value":"cap"}}}]}]}}]} as unknown as DocumentNode<ContentDocumentItemsCountQuery, ContentDocumentItemsCountQueryVariables>;
export const ContentDocumentIndexChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"ContentDocumentIndexChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"documentIndexChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}}]}}]}}]} as unknown as DocumentNode<ContentDocumentIndexChangedSubscription, ContentDocumentIndexChangedSubscriptionVariables>;
export const AssetFieldPreviewsDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetFieldPreviews"},"variableDefinitions":[{"kind":"VariableDefinition","variable":{"kind":"Variable","name":{"kind":"Name","value":"ids"}},"type":{"kind":"NonNullType","type":{"kind":"ListType","type":{"kind":"NonNullType","type":{"kind":"NamedType","name":{"kind":"Name","value":"UUID"}}}}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetPreviews"},"arguments":[{"kind":"Argument","name":{"kind":"Name","value":"ids"},"value":{"kind":"Variable","name":{"kind":"Name","value":"ids"}}}],"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"FragmentSpread","name":{"kind":"Name","value":"AssetFieldEnrichment"}}]}}]}},{"kind":"FragmentDefinition","name":{"kind":"Name","value":"AssetFieldEnrichment"},"typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"Asset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"rowId"}},{"kind":"Field","name":{"kind":"Name","value":"contentType"}},{"kind":"Field","name":{"kind":"Name","value":"altText"}},{"kind":"Field","name":{"kind":"Name","value":"caption"}},{"kind":"Field","name":{"kind":"Name","value":"watermark"}},{"kind":"Field","name":{"kind":"Name","value":"watermarkPosition"}},{"kind":"Field","name":{"kind":"Name","value":"customMetadata"}},{"kind":"Field","name":{"kind":"Name","value":"updatedAt"}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"ImageAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}},{"kind":"Field","name":{"kind":"Name","value":"thumbhash"}}]}},{"kind":"InlineFragment","typeCondition":{"kind":"NamedType","name":{"kind":"Name","value":"VideoAsset"}},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"width"}},{"kind":"Field","name":{"kind":"Name","value":"height"}}]}}]}}]} as unknown as DocumentNode<AssetFieldPreviewsQuery, AssetFieldPreviewsQueryVariables>;
export const AssetWatermarkConfigDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"query","name":{"kind":"Name","value":"AssetWatermarkConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetWatermarkConfig"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"enabled"}},{"kind":"Field","name":{"kind":"Name","value":"position"}},{"kind":"Field","name":{"kind":"Name","value":"positions"}}]}}]}}]} as unknown as DocumentNode<AssetWatermarkConfigQuery, AssetWatermarkConfigQueryVariables>;
export const AssetRecordChangedDocument = {"kind":"Document","definitions":[{"kind":"OperationDefinition","operation":"subscription","name":{"kind":"Name","value":"AssetRecordChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"assetChanged"},"selectionSet":{"kind":"SelectionSet","selections":[{"kind":"Field","name":{"kind":"Name","value":"event"}},{"kind":"Field","name":{"kind":"Name","value":"id"}}]}}]}}]} as unknown as DocumentNode<AssetRecordChangedSubscription, AssetRecordChangedSubscriptionVariables>;