import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  loading: { defaultMessage: 'Loading preview' },
  notFoundTitle: { defaultMessage: 'Nothing to preview' },
  notFoundDescription: {
    defaultMessage: 'The document could not be loaded.',
  },
  errorTitle: { defaultMessage: 'The preview failed to load' },
  retry: { defaultMessage: 'Retry' },
  exitPreview: { defaultMessage: 'Exit preview' },
  emptyPreview: { defaultMessage: 'This document has no content yet.' },
  alwaysActive: { defaultMessage: 'Always active' },
  activeFrom: { defaultMessage: 'From {date}' },
  activeUntil: { defaultMessage: 'Until {date}' },
})
