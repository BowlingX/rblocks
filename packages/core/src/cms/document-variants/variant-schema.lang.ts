import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  displayNameLabel: { defaultMessage: 'Display name' },
  displayNamePlaceholder: { defaultMessage: 'Christmas takeover' },
  startAtLabel: { defaultMessage: 'Active from' },
  endAtLabel: { defaultMessage: 'Active until' },
  endAtAfterStartAt: {
    defaultMessage: 'Active until must be after active from.',
  },
  variantsLabel: { defaultMessage: 'Versions' },
  variantsRequired: { defaultMessage: 'At least one version is required.' },
})
