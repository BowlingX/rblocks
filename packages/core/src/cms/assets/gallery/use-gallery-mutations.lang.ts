import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    moveAssetFailed: {
      defaultMessage: 'Could not move the asset. Please try again.',
    },
    deleteAssetFailed: {
      defaultMessage: 'Could not delete the asset. Please try again.',
    },
  }),
  assetMoved: defineMessage<{ readonly folder: MessageValue }>({
    defaultMessage: 'Moved to {folder}',
  }),
}
