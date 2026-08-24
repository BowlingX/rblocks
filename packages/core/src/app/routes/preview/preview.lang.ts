import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  notFoundTitle: { defaultMessage: 'Nothing to preview' },
  notFoundDescription: {
    defaultMessage: 'The document could not be loaded.',
  },
  noLiveTitle: { defaultMessage: 'Nothing is published yet' },
  noLiveDescription: {
    defaultMessage: 'Publish this document to preview the live version.',
  },
  errorTitle: { defaultMessage: 'The preview failed to load' },
  retry: { defaultMessage: 'Retry' },
  exitPreview: { defaultMessage: 'Exit preview' },
  emptyPreview: { defaultMessage: 'This document has no content yet.' },
  alwaysActive: { defaultMessage: 'Always active' },
  activeFrom: { defaultMessage: 'From {date}' },
  activeUntil: { defaultMessage: 'Until {date}' },
  navigationBlocked: { defaultMessage: 'Navigation blocked' },
  navigationBlockedDescription: {
    defaultMessage: 'Links and forms do not navigate inside the preview.',
  },
})
