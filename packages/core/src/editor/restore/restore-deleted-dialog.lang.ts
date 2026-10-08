import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    title: { defaultMessage: 'Restore deleted items' },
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
    empty: { defaultMessage: 'No deleted items to restore.' },
    untitled: { defaultMessage: 'Untitled' },
    confirmRestoreDescription: {
      defaultMessage: 'The item returns to its previous location.',
    },
  }),
  deletedCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {# deleted item} other {# deleted items}}',
  }),
  confirmRestoreTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Restore {name}?',
  }),
}
