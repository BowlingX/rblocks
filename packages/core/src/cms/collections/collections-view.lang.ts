import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    collections: { defaultMessage: 'Collections' },
    resizeCollections: { defaultMessage: 'Resize collections' },
    loading: { defaultMessage: 'Loading collections' },
    noCollections: {
      defaultMessage: 'This app defines no collections yet.',
    },
    searchLabel: { defaultMessage: 'Search items' },
    searchPlaceholder: { defaultMessage: 'Search…' },
    addItem: { defaultMessage: 'Add item' },
    moreActions: { defaultMessage: 'More actions' },
    importCsv: { defaultMessage: 'Import CSV…' },
    exportCsv: { defaultMessage: 'Export CSV' },
    deleteSelected: { defaultMessage: 'Delete selected' },
    newItem: { defaultMessage: 'New item' },
    deleteFailed: { defaultMessage: 'Could not delete the item' },
    unpublishFailed: { defaultMessage: 'Could not unpublish the item' },
    moveFailed: { defaultMessage: 'Could not move the item' },
    unpublishTitle: { defaultMessage: 'Unpublish this item?' },
    unpublishDescription: {
      defaultMessage:
        'The item goes offline with the next publish. Its draft stays.',
    },
    unpublished: { defaultMessage: 'Unpublishing with the next publish' },
    publishFailed: { defaultMessage: 'Could not publish the item' },
    publishQueued: { defaultMessage: 'Publishing with the next publish' },
    unpublishCancelled: { defaultMessage: 'Unpublish cancelled' },
    deleteDescription: {
      defaultMessage:
        'Published items stay live until the deletion is published.',
    },
    deleteSubtreeDescription: {
      defaultMessage:
        'The items below move to the trash too. Published items stay live until the deletion is published.',
    },
    trash: { defaultMessage: 'Deleted items' },
    backToItems: { defaultMessage: 'Back to items' },
    restore: { defaultMessage: 'Restore' },
    restoreSelected: { defaultMessage: 'Restore selected' },
    deletePermanently: { defaultMessage: 'Delete permanently' },
    deleteSelectedPermanently: {
      defaultMessage: 'Delete selected permanently',
    },
    purgeDescription: {
      defaultMessage: 'It cannot be restored afterwards.',
    },
    restoreFailed: { defaultMessage: 'Could not restore the item' },
    purgeFailed: { defaultMessage: 'Could not delete the item permanently' },
    liveUntilPublished: { defaultMessage: 'Live until published' },
    trashEmpty: { defaultMessage: 'No deleted items.' },
    colDeleted: { defaultMessage: 'Deleted' },
    colDeletedBy: { defaultMessage: 'Deleted by' },
    conflictMessage: {
      defaultMessage:
        'Another item took a unique value of this item while it was deleted. Pick a new one to restore it.',
    },
  }),
  deleteTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Delete “{name}”?',
  }),
  deleteManyTitle: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Delete # item?} other {Delete # items?}}',
  }),
  usedBy: defineMessage<{
    readonly field: MessageValue
    readonly holder: MessageValue
  }>({
    defaultMessage: '{field} is used by “{holder}”.',
  }),
  valueTaken: defineMessage<{ readonly holder: MessageValue }>({
    defaultMessage: 'Already used by “{holder}”.',
  }),
  conflictTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Restore “{name}”',
  }),
  purgeTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Delete “{name}” permanently?',
  }),
  purgeManyTitle: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Delete # item permanently?} other {Delete # items permanently?}}',
  }),
  restored: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Item restored} other {# items restored}}',
  }),
  purged: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Item deleted permanently} other {# items deleted permanently}}',
  }),
  restoreSkipped: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {One item needs a new value or location; restore it on its own.} other {# items need new values or locations; restore them one by one.}}',
  }),
  deleted: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Item deleted} other {# items deleted}}',
  }),
}
