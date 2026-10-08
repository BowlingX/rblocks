import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    nameLabel: { defaultMessage: 'Name' },
    nameRequired: { defaultMessage: 'Please enter a name.' },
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
  }),
  title: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Edit {name}',
  }),
  slugBelow: defineMessage<{ readonly prefix: MessageValue }>({
    defaultMessage: 'Follows {prefix}',
  }),
  duplicateFailed: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Could not duplicate {name}.',
  }),
}
