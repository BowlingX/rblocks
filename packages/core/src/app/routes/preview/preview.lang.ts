import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    notFoundTitle: { defaultMessage: 'Nothing to preview' },
    notFoundDescription: {
      defaultMessage: 'The document could not be loaded.',
    },
    noLiveTitle: { defaultMessage: 'Nothing is published yet' },
    noLiveDescription: {
      defaultMessage: 'Publish this document to preview the live version.',
    },
    noVariantTitle: { defaultMessage: 'No variant at this time' },
    noVariantDescription: {
      defaultMessage:
        'No variant of this document is scheduled for the simulated date.',
    },
    errorTitle: { defaultMessage: 'The preview failed to load' },
    retry: { defaultMessage: 'Retry' },
    exitPreview: { defaultMessage: 'Exit preview' },
    emptyPreview: { defaultMessage: 'This document has no content yet.' },
    alwaysActive: { defaultMessage: 'Always active' },
  }),
  activeFrom: defineMessage<{ readonly date: MessageValue }>({
    defaultMessage: 'From {date}',
  }),
  activeUntil: defineMessage<{ readonly date: MessageValue }>({
    defaultMessage: 'Until {date}',
  }),
}
