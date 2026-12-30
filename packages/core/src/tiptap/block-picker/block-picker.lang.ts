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
}>({
  addBlock: {
    defaultMessage: 'Add a block',
  },
  noBlocks: {
    defaultMessage: 'No blocks match',
  },
  tableSize: {
    defaultMessage: 'Table size: {columns} × {rows}',
  },
  table: {
    defaultMessage: 'Table',
  },
  headerRow: {
    defaultMessage: 'Header row',
  },
})
