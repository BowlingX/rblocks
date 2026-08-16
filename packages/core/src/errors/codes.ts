import type { GraphQLFormattedError } from 'graphql'

/**
 * Shared, well-known error codes surfaced from the backend GraphQL API to the
 * client. Both the backend's `maskError` and the client's error handling
 * import from here so they cannot drift.
 *
 * To add a new code:
 *  1. Add an entry to the `ErrorCode` map below.
 *  2. Append a `KNOWN_PG_ERRORS` row if it should map from a PG SQLSTATE +
 *     constraint pair. (Other surfaces — e.g. application-level
 *     `SafeError`s — can use any code without an entry.)
 *  3. The client reads the code via `getErrorCode(graphqlError)`.
 *
 * SQLSTATEs in the `BL*` class are app-defined (Blocks) — raised explicitly in
 * PL/pgSQL via `using errcode = 'BL…'` for cases that have no fitting standard
 * code, so they map by SQLSTATE alone (no message matching).
 */

export const ErrorCode = {
  SlugConflict: 'SLUG_CONFLICT',
  FolderNameConflict: 'FOLDER_NAME_CONFLICT',
  InvalidTreeParent: 'INVALID_TREE_PARENT',
  PublishedUrlConflict: 'PUBLISHED_URL_CONFLICT',
  PublishOpConflict: 'PUBLISH_OP_CONFLICT',
  RestoreParentMissing: 'RESTORE_PARENT_MISSING',
  RestoreVariantMissing: 'RESTORE_VARIANT_MISSING',
  AssetUploadState: 'ASSET_UPLOAD_STATE',
  AssetPendingLimit: 'ASSET_PENDING_LIMIT',
  AssetMimeForbidden: 'ASSET_MIME_FORBIDDEN',
  AssetTooLarge: 'ASSET_TOO_LARGE',
  AssetMetadataTooLarge: 'ASSET_METADATA_TOO_LARGE',
  StorageNotConfigured: 'STORAGE_NOT_CONFIGURED',
  TooManyIds: 'TOO_MANY_IDS',
} as const

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode]

const ERROR_CODE_VALUES = new Set<string>(Object.values(ErrorCode))

interface PgErrorMapping {
  sqlstate: string
  /** When provided, must also match the `constraint` on the original PG error. */
  constraint?: string
  /** When provided, must also match a substring of the original PG message. */
  messageIncludes?: string
  code: ErrorCode
  /** User-facing message that ships in the masked error. */
  message: string
}

export const KNOWN_PG_ERRORS: readonly PgErrorMapping[] = [
  {
    sqlstate: '23505',
    constraint: 'document_tree_document_slug_unique_per_parent',
    code: ErrorCode.SlugConflict,
    message:
      "A document with this slug already exists at this level. Folders don't create separate namespaces — only documents do.",
  },
  {
    sqlstate: '23505',
    constraint: 'document_tree_slug_path_unique',
    code: ErrorCode.SlugConflict,
    message:
      "A document with this slug already exists at this level. Folders don't create separate namespaces — only documents do.",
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
    sqlstate: 'P0001',
    messageIncludes: 'can only live inside folders or at the root',
    code: ErrorCode.InvalidTreeParent,
    message:
      'This item can only be placed inside a folder or at the top level.',
  },
  {
    sqlstate: '23503',
    messageIncludes: 'no longer exists; pass a target parent',
    code: ErrorCode.RestoreParentMissing,
    message:
      'The original location no longer exists — choose where to restore this item.',
  },
  {
    sqlstate: 'BL001',
    code: ErrorCode.RestoreVariantMissing,
    message:
      'The variant for this version was deleted — choose a variant to restore its content into.',
  },
  {
    sqlstate: 'BL002',
    code: ErrorCode.AssetUploadState,
    message: 'This upload is not in a state that allows this operation.',
  },
  {
    sqlstate: 'BL003',
    code: ErrorCode.AssetPendingLimit,
    message: 'Too many uploads in progress — finish or cancel some first.',
  },
  {
    sqlstate: 'BL004',
    code: ErrorCode.TooManyIds,
    message: 'Too many ids for one lookup — request them in smaller batches.',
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
