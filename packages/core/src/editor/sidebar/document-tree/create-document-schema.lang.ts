import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  nameLabel: { defaultMessage: 'Name' },
  namePlaceholder: { defaultMessage: 'Untitled' },
  nameRequired: { defaultMessage: 'Please enter a name.' },
  slugLabel: { defaultMessage: 'Slug' },
  slugPlaceholder: { defaultMessage: 'auto-generated' },
  slugRequired: { defaultMessage: 'A slug is required.' },
  typeLabel: { defaultMessage: 'Type' },
  useTemplateLabel: { defaultMessage: 'Use template' },
  templateLabel: { defaultMessage: 'Template' },
  templatePlaceholder: { defaultMessage: 'Select a template…' },
  templateRequired: { defaultMessage: 'Please select a template.' },
  sourceLabel: { defaultMessage: 'Source' },
  sourceDescription: {
    defaultMessage:
      'Start from a blank document type, or create from an existing template.',
  },
})
