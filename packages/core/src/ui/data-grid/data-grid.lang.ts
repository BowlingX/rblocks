import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    empty: { defaultMessage: 'No items to display' },
    selectAll: { defaultMessage: 'Select all rows' },
    selectRow: { defaultMessage: 'Select row' },
    selectColumn: { defaultMessage: 'Selection' },
    resizeColumn: { defaultMessage: 'Resize column' },
    expandRow: { defaultMessage: 'Expand row' },
    collapseRow: { defaultMessage: 'Collapse row' },
    reorderColumn: { defaultMessage: 'Order' },
    dragRow: { defaultMessage: 'Drag to reorder' },
    refresh: { defaultMessage: 'Refresh' },
  }),
  loadedOfTotal: defineMessage<{
    readonly items: MessageValue
    readonly loaded: number | bigint
  }>({
    defaultMessage: '{loaded, number} of {items}',
  }),
}
