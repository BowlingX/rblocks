import { defineMessage, type MessageValue } from 'react-intl'

export const messages = {
  back: defineMessage<{ readonly page: MessageValue }>({
    defaultMessage: 'Back to {page}',
  }),
}
