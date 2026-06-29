import { type MessageDescriptor, defineMessages } from 'react-intl'

import type { ErrorCode } from './codes.js'

export const errorMessages: Record<ErrorCode | 'generic', MessageDescriptor> =
  defineMessages({
    SLUG_CONFLICT: {
      defaultMessage: 'An item with this slug already exists at this level.',
    },
    FOLDER_NAME_CONFLICT: {
      defaultMessage: 'A folder with this name already exists at this level.',
    },
    INVALID_TREE_PARENT: {
      defaultMessage:
        'This item can only be placed inside a folder or at the top level.',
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
    generic: { defaultMessage: 'Something went wrong. Please try again.' },
  })
