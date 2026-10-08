import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    paragraph: { defaultMessage: 'Paragraph' },
    blockType: { defaultMessage: 'Block type' },
  }),
  heading: defineMessage<{ readonly level: MessageValue }>({
    defaultMessage: 'Heading {level}',
  }),
}
