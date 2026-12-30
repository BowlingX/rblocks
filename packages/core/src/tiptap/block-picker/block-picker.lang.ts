import type { NoMessageValues, MessageValue } from 'react-intl'

import { defineMessages } from 'react-intl'

export const messages = defineMessages<{
  readonly addBlock: NoMessageValues
  readonly noBlocks: NoMessageValues
  readonly tableSize: {
    readonly columns: MessageValue
    readonly rows: MessageValue
  }
  readonly table: NoMessageValues
  readonly headerRow: NoMessageValues
  readonly back: NoMessageValues
}>({
  addBlock: {
    defaultMessage: 'Add a block',
  },
  noBlocks: {
    defaultMessage: 'No blocks match',
  },
  tableSize: {
    defaultMessage: 'Table size: {rows} × {columns}',
  },
  table: {
    defaultMessage: 'Table',
  },
  headerRow: {
    defaultMessage: 'Header row',
  },
  back: {
    defaultMessage: 'Back',
  },
})
