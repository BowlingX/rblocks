import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Edit image' },
  apply: { defaultMessage: 'Apply' },
  cancel: { defaultMessage: 'Cancel' },
  detailsLabel: { defaultMessage: 'Image details' },
  altLabel: { defaultMessage: 'Alternative text' },
  altHelp: {
    defaultMessage:
      'Replaces the alternative text of the asset in this place only.',
  },
  altPlaceholder: { defaultMessage: 'Describe the image' },
  priorityLabel: { defaultMessage: 'Load with high priority' },
  priorityHelp: {
    defaultMessage:
      'For an image visible without scrolling. Loads it immediately instead of when it comes into view.',
  },
})
