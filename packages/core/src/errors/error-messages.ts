import { defineMessages, type TypedMessageDescriptor } from 'react-intl'

import type { ErrorCode } from './codes.js'

export const errorMessages = defineMessages({
  TOO_MANY_IDS: {
    defaultMessage:
      'Too many ids for one lookup — request them in smaller batches.',
  },
  SLUG_CONFLICT: {
    defaultMessage: 'An item with this slug already exists at this level.',
  },
  INVALID_SLUG: {
    defaultMessage:
      'Slugs may only contain lowercase letters, digits and . _ ~ -, and must start and end with a letter or digit.',
  },
  FOLDER_NAME_CONFLICT: {
    defaultMessage: 'A folder with this name already exists at this level.',
  },
  INVALID_TREE_PARENT: {
    defaultMessage:
      'This item can only be placed inside a folder or at the top level.',
  },
  HOMEPAGE_NESTING: {
    defaultMessage:
      'The homepage stays at the top level and cannot contain other pages.',
  },
  PUBLISHED_URL_CONFLICT: {
    defaultMessage:
      'Publishing this would create a duplicate URL on the live site.',
  },
  PUBLISH_OP_CONFLICT: {
    defaultMessage:
      'This change conflicts with another pending publish. Refresh and try again.',
  },
  RESTORE_PARENT_MISSING: {
    defaultMessage:
      'The original location no longer exists — choose where to restore this item.',
  },
  RESTORE_VARIANT_MISSING: {
    defaultMessage:
      'The variant for this version was deleted — choose a variant to restore its content into.',
  },
  ASSET_UPLOAD_STATE: {
    defaultMessage: 'This upload is not in a state that allows this operation.',
  },
  ASSET_PENDING_LIMIT: {
    defaultMessage:
      'Too many uploads in progress — finish or cancel some first.',
  },
  ASSET_MIME_FORBIDDEN: {
    defaultMessage: 'This file type is not accepted.',
  },
  ASSET_TOO_LARGE: {
    defaultMessage: 'This file exceeds the maximum allowed size.',
  },
  ASSET_METADATA_TOO_LARGE: {
    defaultMessage: 'The custom metadata for this asset is too large.',
  },
  STORAGE_NOT_CONFIGURED: {
    defaultMessage: 'File storage is not configured on this server.',
  },
  ADMIN_LOCKOUT: {
    defaultMessage:
      'Password sign-in is switched off, so at least one admin must keep a working identity provider.',
  },
  SELF_ADMIN_ACTION: {
    defaultMessage: 'You cannot apply this action to your own account.',
  },
  LAST_ADMIN: { defaultMessage: 'At least one active admin must remain.' },
  NOT_INVITED: { defaultMessage: 'Only pending invitations can be revoked.' },
  USER_EXISTS: {
    defaultMessage: 'A user with this email address already exists.',
  },
  INVALID_INPUT: { defaultMessage: 'Some fields have invalid values.' },
  SECOND_FACTOR_SELF_REQUIRED: {
    defaultMessage:
      'Set up an authenticator app or passkey for your own account before requiring one.',
  },
  COLLECTION_ITEM_CONFLICT: {
    defaultMessage:
      'This item changed since you opened it. Reload it and apply your edit again.',
  },
  COLLECTION_RETIRED: {
    defaultMessage:
      'The app no longer defines this collection, so its items cannot change.',
  },
  COLLECTION_VALUE_TAKEN: {
    defaultMessage: 'Another item already uses this value for a unique field.',
  },
  CONTENT_REQUEST_INVALID: {
    defaultMessage:
      'This query does not fit: a field is not indexed, a condition does not apply to it or a value has the wrong type.',
  },
  CONTENT_CURSOR_STALE: {
    defaultMessage:
      'The list changed while you paged through it. Start again from the first page.',
  },
  COLLECTION_ITEM_LIVE: {
    defaultMessage:
      'This item is still live. It can be deleted permanently once its deletion is published.',
  },
  COLLECTION_PARENT_INVALID: {
    defaultMessage:
      'The parent must be another item of this collection, and not one below this item.',
  },
  COLLECTION_CASCADE_TOO_LARGE: {
    defaultMessage:
      'Deleting this item would change more than 10,000 items at once.',
  },
  COLLECTION_ITEM_DELETED: {
    defaultMessage:
      'This item is in the trash. Restore it before changing it, or publish its deletion to free its unique values.',
  },
  COLLECTION_ITEM_MISSING: { defaultMessage: 'This item no longer exists.' },
  COLLECTION_UNKNOWN: {
    defaultMessage:
      'The backend does not know this collection yet. It is added when the app syncs its schema.',
  },
  ASSET_CONFLICT: {
    defaultMessage:
      'This asset changed since you opened it. Reload it and apply your edit again.',
  },
  ASSET_REPLACE_KIND: {
    defaultMessage:
      'The new file must be the same kind as the one it replaces: an image for an image, a video for a video, any other file for a file.',
  },
  ASSET_REPLACE_IN_FLIGHT: {
    defaultMessage:
      'A new file for this asset is still uploading. Wait for it to finish or cancel it.',
  },
  TRASH_ENTRY_LIVE: {
    defaultMessage:
      'Something here is still live. It can be deleted permanently once its deletion is published.',
  },
  VARIANT_LIMIT: {
    defaultMessage:
      'A document holds at most 100 variants. Delete one before adding another.',
  },
  TREE_PARENT_MISSING: {
    defaultMessage:
      'The folder or page to place this under does not exist; it may have been deleted. Choose another place.',
  },
  HOMEPAGE_TAKEN: {
    defaultMessage:
      'The site has a homepage already. Only one top-level page has an empty slug; give this page a slug, or change the homepage.',
  },
  generic: { defaultMessage: 'Something went wrong. Please try again.' },
}) satisfies Record<ErrorCode | 'generic', TypedMessageDescriptor>
