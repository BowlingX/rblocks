import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    title: { defaultMessage: 'Trash' },
    gridLabel: { defaultMessage: 'Deleted items' },
    colName: { defaultMessage: 'Name' },
    colPath: { defaultMessage: 'Path' },
    colKind: { defaultMessage: 'Type' },
    colDeleted: { defaultMessage: 'Deleted' },
    colDeletedBy: { defaultMessage: 'Deleted by' },
    colPublished: { defaultMessage: 'Published' },
    kindDocument: { defaultMessage: 'Page' },
    kindSymbol: { defaultMessage: 'Symbol' },
    kindTemplate: { defaultMessage: 'Template' },
    kindAsset: { defaultMessage: 'Asset' },
    kindFolder: { defaultMessage: 'Folder' },
    publishedYes: { defaultMessage: 'Yes' },
    publishedNo: { defaultMessage: 'No' },
    empty: { defaultMessage: 'The trash is empty.' },
    untitled: { defaultMessage: 'Untitled' },
    confirmRestoreDescription: {
      defaultMessage: 'The item returns to its previous location.',
    },
    confirmPurgeDescription: {
      defaultMessage:
        'This cannot be undone. Content that still uses it loses it.',
    },
    confirmPurgeFolderDescription: {
      defaultMessage:
        'This cannot be undone and includes the deleted items inside it. Content that still uses them loses them.',
    },
    emptyTrash: { defaultMessage: 'Empty trash' },
    confirmEmptyTitle: { defaultMessage: 'Empty the trash?' },
    confirmEmptyDescription: {
      defaultMessage:
        'Every deleted item is deleted permanently. Content that still uses them loses them.',
    },
    purgeFailed: { defaultMessage: 'Couldn’t delete permanently' },
    liveUntilPublished: { defaultMessage: 'Live until published' },
    liveHint: {
      defaultMessage: 'Permanently removable when deletion is published',
    },
  }),
  deletedCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {# deleted item} other {# deleted items}}',
  }),
  confirmRestoreTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Restore {name}?',
  }),
  confirmPurgeTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Delete {name} permanently?',
  }),
}
