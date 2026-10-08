import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    title: { defaultMessage: 'Version history' },
    gridLabel: { defaultMessage: 'Publish history' },
    colWhen: { defaultMessage: 'When' },
    colStatus: { defaultMessage: 'Status' },
    colCreatedBy: { defaultMessage: 'Created by' },
    colBy: { defaultMessage: 'Published by' },
    colAction: { defaultMessage: 'Action' },
    actionPublish: { defaultMessage: 'Published' },
    actionUnpublish: { defaultMessage: 'Unpublished' },
    badgeCurrent: { defaultMessage: 'Current' },
    compare: { defaultMessage: 'Compare' },
    diffTitle: { defaultMessage: 'Version changes' },
    diffToolbar: { defaultMessage: 'Diff tools' },
    firstVersion: { defaultMessage: 'First published version' },
    diffUnavailable: { defaultMessage: 'This version is no longer available.' },
    deletedVariant: { defaultMessage: 'Deleted variant' },
    restoreFailed: { defaultMessage: 'Couldn’t restore' },
    empty: { defaultMessage: 'No published versions yet.' },
    confirmRestoreTitle: { defaultMessage: 'Restore this version?' },
  }),
  versionCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# version} other {# versions}}',
  }),
  comparedWith: defineMessage<{ readonly date: MessageValue }>({
    defaultMessage: 'Changes since the version from {date}',
  }),
  confirmRestoreDescription: defineMessage<{ readonly date: MessageValue }>({
    defaultMessage: 'The draft is replaced with the version from {date}.',
  }),
}
