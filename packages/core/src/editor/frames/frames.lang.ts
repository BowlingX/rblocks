import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    widthUnit: { defaultMessage: 'px' },
    add: { defaultMessage: 'Add breakpoint' },
    remove: { defaultMessage: 'Remove breakpoint' },
  }),
  addViewport: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Add {name}',
  }),
  changeWidth: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Change width of {name}',
  }),
  widthOf: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Width of {name}',
  }),
  pixels: defineMessage<{ readonly width: MessageValue }>({
    defaultMessage: '{width} pixels',
  }),
}
