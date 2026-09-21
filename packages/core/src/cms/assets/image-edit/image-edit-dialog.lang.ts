import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Edit image' },
  apply: { defaultMessage: 'Apply' },
  cancel: { defaultMessage: 'Cancel' },
  detailsLabel: { defaultMessage: 'Image details' },
  placementNotice: {
    defaultMessage:
      'These settings apply to this place only. The asset itself stays unchanged.',
  },
  altLabel: { defaultMessage: 'Alternative text' },
  altPlaceholder: { defaultMessage: 'Describe the image' },
  captionLabel: { defaultMessage: 'Caption' },
  captionPlaceholder: { defaultMessage: 'Caption of the asset' },
  overridesLabel: { defaultMessage: 'Metadata' },
  overridesInvalid: {
    defaultMessage: 'The overridable asset details are misconfigured',
  },
  priorityLabel: { defaultMessage: 'Load with high priority' },
  priorityHelp: {
    defaultMessage:
      'For an image visible without scrolling. Loads it immediately instead of when it comes into view.',
  },
})
