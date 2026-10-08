import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    emptyWorkspace: { defaultMessage: 'Empty workspace' },
    untitled: { defaultMessage: 'Untitled' },
    symbol: { defaultMessage: 'Symbol' },
    workspaceLoading: { defaultMessage: 'Workspace loading' },
    workspace: { defaultMessage: 'Workspace' },
  }),
  variantTooltip: defineMessage<{ readonly variant: MessageValue }>({
    defaultMessage: 'Variant: {variant}',
  }),
}
