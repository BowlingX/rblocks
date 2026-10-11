import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    selectParentNode: { defaultMessage: 'Select parent node' },
    dragNode: { defaultMessage: 'Drag node' },
    moreActions: { defaultMessage: 'More actions' },
    addComponentAfter: { defaultMessage: 'Add component after' },
  }),
  dragNodeNamed: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Drag {name}',
  }),
}
