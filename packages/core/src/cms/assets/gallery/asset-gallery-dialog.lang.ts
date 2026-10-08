import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    title: { defaultMessage: 'Assets' },
    pickerTitle: { defaultMessage: 'Select an asset' },
    upload: { defaultMessage: 'Upload' },
    uploadConfigError: {
      defaultMessage:
        'Could not load the upload configuration. Please try again.',
    },
    pickerCancel: { defaultMessage: 'Cancel' },
    deleteAsset: { defaultMessage: 'Delete' },
    confirmDeleteDescription: {
      defaultMessage: 'The asset is removed from the library.',
    },
  }),
  confirmDeleteTitle: defineMessage<{ readonly name: MessageValue }>({
    defaultMessage: 'Delete {name}?',
  }),
  pickerSelected: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, =0 {No assets selected} one {# asset selected} other {# assets selected}}',
  }),
  pickerSelectedOfMax: defineMessage<{
    readonly count: MessageValue
    readonly max: MessageValue
  }>({
    defaultMessage: '{count} of {max} selected',
  }),
  pickerConfirm: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      'Add {count, plural, =0 {assets} one {# asset} other {# assets}}',
  }),
}
