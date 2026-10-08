import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    clear: { defaultMessage: 'Clear' },
    remove: { defaultMessage: 'Remove' },
    togglePopup: { defaultMessage: 'Toggle popup' },
    options: { defaultMessage: 'Options' },
    noResults: { defaultMessage: 'No results' },
    searching: { defaultMessage: 'Searching…' },
    resolving: { defaultMessage: 'Loading…' },
    startTypingToSearch: { defaultMessage: 'Start typing to search' },
    loadOptionsFailed: { defaultMessage: 'Could not load options' },
  }),
  createOption: defineMessage<{ readonly value: MessageValue }>({
    defaultMessage: 'Add "{value}"',
  }),
}
