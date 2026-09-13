import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Version history' },
  gridLabel: { defaultMessage: 'Publish history' },
  colWhen: { defaultMessage: 'When' },
  colStatus: { defaultMessage: 'Status' },
  colBy: { defaultMessage: 'Published by' },
  colAction: { defaultMessage: 'Action' },
  actionPublish: { defaultMessage: 'Published' },
  actionUnpublish: { defaultMessage: 'Unpublished' },
  badgeCurrent: { defaultMessage: 'Current' },
  deletedVariant: { defaultMessage: 'Deleted variant' },
  restoreFailed: { defaultMessage: 'Couldn’t restore' },
  empty: { defaultMessage: 'No published versions yet.' },
})
