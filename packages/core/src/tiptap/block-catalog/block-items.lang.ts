import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    text: { defaultMessage: 'Text' },
    bulletList: { defaultMessage: 'Bulleted list' },
    orderedList: { defaultMessage: 'Numbered list' },
    blockquote: { defaultMessage: 'Quote' },
    codeBlock: { defaultMessage: 'Code block' },
    table: { defaultMessage: 'Table' },
    image: { defaultMessage: 'Image' },
    video: { defaultMessage: 'Video' },
    basicBlocks: { defaultMessage: 'Basic blocks' },
    media: { defaultMessage: 'Media' },
  }),
  heading: defineMessage<{ readonly level: MessageValue }>({
    defaultMessage: 'Heading {level}',
  }),
}
