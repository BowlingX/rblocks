import { defineMessages } from 'react-intl'

export const messages = defineMessages({
  colName: { defaultMessage: 'Name' },
  colType: { defaultMessage: 'Type' },
  colSize: { defaultMessage: 'Size' },
  colCreated: { defaultMessage: 'Created' },
  edit: { defaultMessage: 'Edit' },
  showUsage: { defaultMessage: 'Show usage' },
  delete: { defaultMessage: 'Delete' },
  empty: { defaultMessage: 'No assets found.' },
  assetCount: {
    defaultMessage: '{count, plural, one {# asset} other {# assets}}',
  },
  searchResultCount: {
    defaultMessage: '{count, plural, one {# result} other {# results}}',
  },
  typeImage: { defaultMessage: 'Image' },
  typeVideo: { defaultMessage: 'Video' },
  typeFile: { defaultMessage: 'File' },
})
