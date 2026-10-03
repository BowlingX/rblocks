import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Edit image' },
  apply: { defaultMessage: 'Apply' },
  cancel: { defaultMessage: 'Cancel' },
  detailsLabel: { defaultMessage: 'Image details' },
  placementNotice: {
    defaultMessage:
      'Changes made here apply to this instance of the asset only.',
  },
  altLabel: { defaultMessage: 'Alternative text' },
  altPlaceholder: { defaultMessage: 'Describe the image' },
  captionLabel: { defaultMessage: 'Caption' },
  captionPlaceholder: { defaultMessage: 'Caption of the asset' },
  captionText: { defaultMessage: 'Text' },
  captionHidden: { defaultMessage: 'Hidden' },
  overridesLabel: { defaultMessage: 'Metadata' },
  priorityLabel: { defaultMessage: 'Load with high priority' },
  priorityHelp: {
    defaultMessage:
      'For an image visible without scrolling. Loads it immediately instead of when it comes into view.',
  },
})
