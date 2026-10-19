import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    importFailed: { defaultMessage: 'Could not import the file' },
    exportFailed: { defaultMessage: 'Could not export the items' },
  }),
  exportTooLarge: defineMessage<{ readonly size: MessageValue }>({
    defaultMessage:
      'This export is over {size} MB. Chrome and Edge save it directly.',
  }),
  imported: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Imported # item} other {Imported # items}}',
  }),
  importStopped: defineMessage<{
    readonly count: number | bigint
    readonly row: MessageValue
  }>({
    defaultMessage:
      '{count, plural, one {Imported # item} other {Imported # items}} before row {row} failed',
  }),
  skipped: defineMessage<{
    readonly count: number | bigint
    readonly rows: MessageValue
  }>({
    defaultMessage:
      '{count, plural, one {# row did not fit the fields and was skipped} other {# rows did not fit the fields and were skipped}}: {rows}',
  }),
}
