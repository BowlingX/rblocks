import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  title: { defaultMessage: 'Assets' },
  pickerTitle: { defaultMessage: 'Select an asset' },
  upload: { defaultMessage: 'Upload' },
  uploadConfigError: {
    defaultMessage:
      'Could not load the upload configuration. Please try again.',
  },
  pickerCancel: { defaultMessage: 'Cancel' },
  deleteAsset: { defaultMessage: 'Delete' },
  confirmDeleteTitle: { defaultMessage: 'Delete {name}?' },
  confirmDeleteDescription: {
    defaultMessage: 'The asset is removed from the library.',
  },
  pickerSelected: {
    defaultMessage:
      '{count, plural, =0 {No assets selected} one {# asset selected} other {# assets selected}}',
  },
  pickerSelectedOfMax: { defaultMessage: '{count} of {max} selected' },
  pickerConfirm: {
    defaultMessage:
      'Add {count, plural, =0 {assets} one {# asset} other {# assets}}',
  },
})
