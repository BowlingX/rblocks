import { defineMessage, defineMessages } from 'react-intl'

export const messages = {
  ...defineMessages({
    colPreview: { defaultMessage: 'Preview' },
    colName: { defaultMessage: 'Name' },
    colType: { defaultMessage: 'Type' },
    colSize: { defaultMessage: 'Size' },
    colCreated: { defaultMessage: 'Created' },
    edit: { defaultMessage: 'Edit' },
    showUsage: { defaultMessage: 'Show usage' },
    delete: { defaultMessage: 'Delete' },
    empty: { defaultMessage: 'No assets found.' },
    typeImage: { defaultMessage: 'Image' },
    typeVideo: { defaultMessage: 'Video' },
    typeFile: { defaultMessage: 'File' },
  }),
  assetCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# asset} other {# assets}}',
  }),
  searchResultCount: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {# result} other {# results}}',
  }),
}
