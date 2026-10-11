import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    collections: { defaultMessage: 'Collections' },
    resizeCollections: { defaultMessage: 'Resize collections' },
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
    deleteDescription: {
      defaultMessage:
        'Published items stay live until the deletion is published.',
    },
  }),
  deleteTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Delete “{name}”?',
  }),
  deleteManyTitle: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Delete # item?} other {Delete # items?}}',
  }),
  deleted: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Item deleted} other {# items deleted}}',
  }),
}
