import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Edit {name}' },
  nameLabel: { defaultMessage: 'Name' },
  nameRequired: { defaultMessage: 'Please enter a name.' },
  slugBelow: { defaultMessage: 'Follows {prefix}' },
  slugHomepage: {
    defaultMessage: 'Leave empty to make this page the homepage (/).',
  },
  iconLabel: { defaultMessage: 'Icon' },
  iconPlaceholder: { defaultMessage: 'Default' },
  save: { defaultMessage: 'Save' },
  saving: { defaultMessage: 'Saving…' },
  addressTitle: { defaultMessage: 'Address' },
  pathLabel: { defaultMessage: 'Path' },
  linkLabel: { defaultMessage: 'Link' },
  edit: { defaultMessage: 'Edit…' },
  duplicateFailed: { defaultMessage: 'Could not duplicate {name}.' },
})
