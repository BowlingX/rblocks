import type { GraphQLFormattedError } from 'graphql'

/**
 * Shared, well-known error codes surfaced from the backend GraphQL API to the
 * client. Both the backend's `maskError` and the client's error handling
 * import from here so they cannot drift.
 *
 * To add a new code:
 *  1. Add an entry to the `ErrorCode` map below.
 *  2. Append a `KNOWN_PG_ERRORS` row if it should map from a PG SQLSTATE +
 *     constraint pair. (Other surfaces, e.g. application-level
 *     `SafeError`s, can use any code without an entry.)
 *  3. The client reads the code via `getErrorCode(graphqlError)`.
 *
 * SQLSTATEs in the `BL*` class are app-defined (Blocks), raised explicitly in
 * PL/pgSQL via `using errcode = 'BL…'` for cases that have no fitting standard
 * code, so they map by SQLSTATE alone (no message matching).
 */

export const ErrorCode = {
  SlugConflict: 'SLUG_CONFLICT',
  InvalidSlug: 'INVALID_SLUG',
  FolderNameConflict: 'FOLDER_NAME_CONFLICT',
  InvalidTreeParent: 'INVALID_TREE_PARENT',
  HomepageNesting: 'HOMEPAGE_NESTING',
  PublishedUrlConflict: 'PUBLISHED_URL_CONFLICT',
  PublishOpConflict: 'PUBLISH_OP_CONFLICT',
  RestoreParentMissing: 'RESTORE_PARENT_MISSING',
  RestoreVariantMissing: 'RESTORE_VARIANT_MISSING',
  AssetUploadState: 'ASSET_UPLOAD_STATE',
  AssetPendingLimit: 'ASSET_PENDING_LIMIT',
  AssetMimeForbidden: 'ASSET_MIME_FORBIDDEN',
  AssetTooLarge: 'ASSET_TOO_LARGE',
  AssetMetadataTooLarge: 'ASSET_METADATA_TOO_LARGE',
  AssetConflict: 'ASSET_CONFLICT',
  AssetReplaceKind: 'ASSET_REPLACE_KIND',
  AssetReplaceInFlight: 'ASSET_REPLACE_IN_FLIGHT',
  TrashEntryLive: 'TRASH_ENTRY_LIVE',
  StorageNotConfigured: 'STORAGE_NOT_CONFIGURED',
  TooManyIds: 'TOO_MANY_IDS',
  AdminLockout: 'ADMIN_LOCKOUT',
  SelfAdminAction: 'SELF_ADMIN_ACTION',
  LastAdmin: 'LAST_ADMIN',
  NotInvited: 'NOT_INVITED',
  UserExists: 'USER_EXISTS',
  InvalidInput: 'INVALID_INPUT',
  SecondFactorSelfRequired: 'SECOND_FACTOR_SELF_REQUIRED',
  CollectionItemConflict: 'COLLECTION_ITEM_CONFLICT',
  CollectionRetired: 'COLLECTION_RETIRED',
  CollectionValueTaken: 'COLLECTION_VALUE_TAKEN',
  ContentRequestInvalid: 'CONTENT_REQUEST_INVALID',
  ContentCursorStale: 'CONTENT_CURSOR_STALE',
  CollectionItemLive: 'COLLECTION_ITEM_LIVE',
  CollectionParentInvalid: 'COLLECTION_PARENT_INVALID',
  CollectionCascadeTooLarge: 'COLLECTION_CASCADE_TOO_LARGE',
  CollectionItemDeleted: 'COLLECTION_ITEM_DELETED',
  CollectionItemMissing: 'COLLECTION_ITEM_MISSING',
  CollectionUnknown: 'COLLECTION_UNKNOWN',
  VariantLimit: 'VARIANT_LIMIT',
  TreeParentMissing: 'TREE_PARENT_MISSING',
  HomepageTaken: 'HOMEPAGE_TAKEN',
} as const

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode]

const ERROR_CODE_VALUES = new Set<string>(Object.values(ErrorCode))

interface PgErrorMapping {
  sqlstate: string
  /** When provided, must also match the `constraint` on the original PG error. */
  constraint?: string
  /** When provided, the original PG error's `constraint` must end with it. */
  constraintSuffix?: string
  /** When provided, must also match a substring of the original PG message. */
  messageIncludes?: string
  code: ErrorCode
  /** User-facing message that ships in the masked error. */
  message: string
  /** Also ships the original PG message as the `reason` extension; for messages written for API callers. */
  forwardReason?: true
}

export const KNOWN_PG_ERRORS: readonly PgErrorMapping[] = [
  {
    sqlstate: '23505',
    constraint: 'document_tree_document_slug_unique_per_parent',
    code: ErrorCode.SlugConflict,
    message:
      "A document with this slug already exists at this level. Folders don't create separate namespaces; only documents do.",
  },
  {
    sqlstate: '23505',
    constraint: 'document_tree_slug_path_unique',
    code: ErrorCode.SlugConflict,
    message:
      "A document with this slug already exists at this level. Folders don't create separate namespaces; only documents do.",
  },
  {
    sqlstate: '23505',
    constraint: 'symbol_tree_slug_path_unique',
    code: ErrorCode.SlugConflict,
    message: 'A symbol with this path already exists.',
  },
  {
    sqlstate: '23505',
    constraint: 'template_tree_slug_path_unique',
    code: ErrorCode.SlugConflict,
    message: 'A template with this path already exists.',
  },
  {
    sqlstate: '23505',
    constraint: 'published_tree_slug_path_unique',
    code: ErrorCode.PublishedUrlConflict,
    message:
      'Publishing this document would create a duplicate URL on the live site.',
  },
  {
    sqlstate: '23505',
    constraint: 'collection_item_slug_path_unique',
    code: ErrorCode.CollectionValueTaken,
    message: 'Another item already uses this slug path.',
  },
  {
    sqlstate: '23505',
    constraint: 'collection_item_published_slug_path_unique',
    code: ErrorCode.PublishedUrlConflict,
    message:
      'Publishing this item would give two live items the same slug path.',
  },
  {
    sqlstate: '23505',
    constraint: 'document_tree_folder_name_unique_per_parent',
    code: ErrorCode.FolderNameConflict,
    message: 'A folder with this name already exists at this level.',
  },
  {
    sqlstate: '23505',
    constraint: 'symbol_tree_slug_unique_per_parent',
    code: ErrorCode.SlugConflict,
    message: 'A symbol with this slug already exists at this level.',
  },
  {
    sqlstate: '23505',
    constraint: 'template_tree_slug_unique_per_parent',
    code: ErrorCode.SlugConflict,
    message: 'A template with this slug already exists at this level.',
  },
  {
    sqlstate: '23514',
    constraintSuffix: '_slug_format',
    code: ErrorCode.InvalidSlug,
    message:
      'Slugs may only contain lowercase letters, digits and . _ ~ -, and must start and end with a letter or digit.',
  },
  {
    sqlstate: 'P0001',
    messageIncludes: 'can only live inside folders or at the root',
    code: ErrorCode.InvalidTreeParent,
    message:
      'This item can only be placed inside a folder or at the top level.',
  },
  {
    sqlstate: '23514',
    constraint: 'document_tree_root_document',
    code: ErrorCode.HomepageNesting,
    message:
      'The homepage stays at the top level and cannot contain other pages.',
  },
  {
    sqlstate: '23503',
    messageIncludes: 'no longer exists; pass a target parent',
    code: ErrorCode.RestoreParentMissing,
    message:
      'The original location no longer exists; choose where to restore this item.',
  },
  {
    sqlstate: 'BL001',
    code: ErrorCode.RestoreVariantMissing,
    message:
      'The variant for this version was deleted; choose a variant to restore its content into.',
  },
  {
    sqlstate: 'BL002',
    code: ErrorCode.AssetUploadState,
    message: 'This upload is not in a state that allows this operation.',
  },
  {
    sqlstate: 'BL003',
    code: ErrorCode.AssetPendingLimit,
    message: 'Too many uploads in progress; finish or cancel some first.',
  },
  {
    sqlstate: 'BL004',
    code: ErrorCode.TooManyIds,
    message: 'Too many ids for one lookup; request them in smaller batches.',
  },
  {
    sqlstate: 'BL005',
    code: ErrorCode.AdminLockout,
    message:
      'Password sign-in is switched off, so at least one admin must keep a working identity provider.',
  },
  {
    sqlstate: 'BL006',
    code: ErrorCode.SecondFactorSelfRequired,
    message:
      'Set up an authenticator app or passkey for your own account before requiring one.',
  },
  {
    sqlstate: 'BL007',
    code: ErrorCode.SelfAdminAction,
    message: 'You cannot apply this action to your own account.',
  },
  {
    sqlstate: 'BL008',
    code: ErrorCode.LastAdmin,
    message: 'At least one active admin must remain.',
  },
  {
    sqlstate: 'BL009',
    code: ErrorCode.NotInvited,
    message: 'Only pending invitations can be revoked.',
  },
  {
    sqlstate: 'BL010',
    code: ErrorCode.HomepageNesting,
    message:
      'The homepage stays at the top level and cannot contain other pages.',
  },
  {
    sqlstate: 'BL011',
    code: ErrorCode.CollectionItemConflict,
    message:
      'This item changed since you opened it. Reload it and apply your edit again.',
  },
  {
    sqlstate: 'BL012',
    code: ErrorCode.CollectionRetired,
    message:
      'The app no longer defines this collection, so its items cannot change.',
  },
  {
    sqlstate: 'BL013',
    code: ErrorCode.ContentRequestInvalid,
    message:
      'This query does not fit: a field is not indexed, a condition does not apply to it or a value has the wrong type.',
    forwardReason: true,
  },
  {
    sqlstate: 'BL014',
    code: ErrorCode.ContentCursorStale,
    message:
      'The list changed while you paged through it. Start again from the first page.',
  },
  {
    sqlstate: 'BL015',
    code: ErrorCode.CollectionValueTaken,
    message: 'Another item already uses this value for a unique field.',
  },
  {
    sqlstate: 'BL016',
    code: ErrorCode.CollectionItemLive,
    message:
      'This item is still live. It can be deleted permanently once its deletion is published.',
  },
  {
    sqlstate: 'BL017',
    code: ErrorCode.CollectionParentInvalid,
    message:
      'The parent must be another item of this collection, and not one below this item.',
  },
  {
    sqlstate: 'BL018',
    code: ErrorCode.VariantLimit,
    message:
      'A document holds at most 100 variants. Delete one before adding another.',
  },
  {
    sqlstate: 'BL019',
    code: ErrorCode.CollectionCascadeTooLarge,
    message: 'Deleting this item would change more than 10,000 items at once.',
  },
  {
    sqlstate: 'BL021',
    code: ErrorCode.AssetConflict,
    message:
      'This asset changed since you opened it. Reload it and apply your edit again.',
  },
  {
    sqlstate: 'BL020',
    code: ErrorCode.RestoreParentMissing,
    message:
      'The original location no longer exists. Choose where to restore this item.',
  },
  {
    sqlstate: 'BL022',
    code: ErrorCode.CollectionItemDeleted,
    message:
      'This item is in the trash. Restore it before changing it, or publish its deletion to free its unique values.',
  },
  {
    sqlstate: 'BL023',
    code: ErrorCode.CollectionItemMissing,
    message: 'This item no longer exists.',
  },
  {
    sqlstate: 'BL024',
    code: ErrorCode.CollectionUnknown,
    message:
      'The backend does not know this collection yet. It is added when the app syncs its schema.',
  },
  {
    sqlstate: 'BL027',
    code: ErrorCode.AssetReplaceKind,
    message:
      'The new file must be the same kind as the one it replaces: an image for an image, a video for a video, any other file for a file.',
  },
  {
    sqlstate: 'BL028',
    code: ErrorCode.AssetReplaceInFlight,
    message:
      'A new file for this asset is still uploading. Wait for it to finish or cancel it.',
  },
  {
    sqlstate: 'BL029',
    code: ErrorCode.TrashEntryLive,
    message:
      'Something here is still live. It can be deleted permanently once its deletion is published.',
  },
  {
    sqlstate: 'BL025',
    code: ErrorCode.HomepageTaken,
    message:
      'The site has a homepage already. Only one top-level page has an empty slug; give this page a slug, or change the homepage.',
  },
  {
    sqlstate: 'BL026',
    code: ErrorCode.TreeParentMissing,
    message:
      'The folder or page to place this under does not exist; it may have been deleted. Choose another place.',
  },
  {
    sqlstate: '23514',
    constraint: 'collection_item_order_key',
    code: ErrorCode.ContentRequestInvalid,
    message:
      'This query does not fit: a field is not indexed, a condition does not apply to it or a value has the wrong type.',
  },
  {
    sqlstate: '23514',
    constraint: 'asset_custom_metadata_size',
    code: ErrorCode.AssetMetadataTooLarge,
    message: 'The custom metadata for this asset exceeds the 64 KiB limit.',
  },
  {
    sqlstate: '23505',
    constraint: 'asset_tree_slug_unique_per_parent',
    code: ErrorCode.SlugConflict,
    message: 'An asset with this filename already exists in this folder.',
  },
  {
    sqlstate: '23505',
    constraint: 'asset_tree_slug_path_unique',
    code: ErrorCode.SlugConflict,
    message: 'An asset with this path already exists.',
  },
] as const

export function findKnownPgError(
  sqlstate: string | undefined | null,
  constraint?: string | undefined | null,
  message?: string | undefined | null,
) {
  if (!sqlstate) return null
  for (const entry of KNOWN_PG_ERRORS) {
    if (entry.sqlstate !== sqlstate) continue
    if (entry.constraint && entry.constraint !== constraint) continue
    if (entry.constraintSuffix && !constraint?.endsWith(entry.constraintSuffix))
      continue
    if (entry.messageIncludes && !message?.includes(entry.messageIncludes))
      continue
    return entry
  }
  return null
}

export type AuthzErrorKind = 'unauthenticated' | 'forbidden'

export function classifyAuthzPgError(
  sqlstate: string | undefined | null,
  message?: string | undefined | null,
) {
  if (!sqlstate) return null
  if (sqlstate === '28000') return 'unauthenticated'
  if (sqlstate === '42501') {
    return message?.includes('permission denied for')
      ? 'unauthenticated'
      : 'forbidden'
  }
  return null
}

/** Reads the typed error code from a masked GraphQL error, if present. */
export function getErrorCode(error: GraphQLFormattedError) {
  const code = error.extensions?.['code']
  if (typeof code !== 'string') return null
  return ERROR_CODE_VALUES.has(code) ? (code as ErrorCode) : null
}
