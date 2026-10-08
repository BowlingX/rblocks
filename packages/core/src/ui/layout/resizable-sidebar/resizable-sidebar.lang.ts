import { defineMessage } from 'react-intl'

export const messages = {
  resize: defineMessage<{ readonly position: string }>({
    defaultMessage:
      '{position, select, left {Resize left sidebar} other {Resize right sidebar}}',
  }),
}
