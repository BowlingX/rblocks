import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  displayNameLabel: { defaultMessage: 'Display name' },
  displayNamePlaceholder: { defaultMessage: 'Christmas takeover' },
  displayNameRequired: { defaultMessage: 'Display name is required.' },
  startAtLabel: { defaultMessage: 'Active from' },
  endAtLabel: { defaultMessage: 'Active until' },
  endAtAfterStartAt: {
    defaultMessage: 'Active until must be after active from.',
  },
  variantsLabel: { defaultMessage: 'Variants' },
  variantsRequired: { defaultMessage: 'At least one variant is required.' },
})
