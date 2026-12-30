import type { MessageTag } from 'react-intl'

import { defineMessage, defineMessages, type MessageValue } from 'react-intl'

export const messages = {
  ...defineMessages({
    addRow: { defaultMessage: 'Add row' },
    addColumn: { defaultMessage: 'Add column' },
    addBoth: { defaultMessage: 'Add row and column' },
    cellOptions: { defaultMessage: 'Cell options' },
    tableOptions: { defaultMessage: 'Table options' },
    addBlock: { defaultMessage: 'Add a block' },
    moveStart: { defaultMessage: 'Move the start of the selection' },
    moveEnd: { defaultMessage: 'Move the end of the selection' },
    headerRow: { defaultMessage: 'Header row' },
    headerColumn: { defaultMessage: 'Header column' },
    headerCell: { defaultMessage: 'Header cell' },
    insertAbove: { defaultMessage: 'Insert above' },
    insertBelow: { defaultMessage: 'Insert below' },
    insertLeft: { defaultMessage: 'Insert left' },
    insertRight: { defaultMessage: 'Insert right' },
    moveUp: { defaultMessage: 'Move up' },
    moveDown: { defaultMessage: 'Move down' },
    moveLeft: { defaultMessage: 'Move left' },
    moveRight: { defaultMessage: 'Move right' },
    duplicate: { defaultMessage: 'Duplicate' },
    clear: { defaultMessage: 'Clear contents' },
    merge: { defaultMessage: 'Merge cells' },
    split: { defaultMessage: 'Split cell' },
    color: { defaultMessage: 'Color' },
    noColor: { defaultMessage: 'No color' },
    distribute: { defaultMessage: 'Distribute columns evenly' },
    fit: { defaultMessage: 'Fit to width' },
    row: { defaultMessage: 'Row' },
    column: { defaultMessage: 'Column' },
    deleteTable: { defaultMessage: 'Delete table' },
  }),
  rowOptions: defineMessage<{ readonly row: MessageValue }>({
    defaultMessage: 'Options for row {row}',
  }),
  columnOptions: defineMessage<{ readonly column: MessageValue }>({
    defaultMessage: 'Options for column {column}',
  }),
  columnWidth: defineMessage<{ readonly column: MessageValue }>({
    defaultMessage: 'Width of column {column}',
  }),
  deleteRows: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage: '{count, plural, one {Delete row} other {Delete # rows}}',
  }),
  deleteColumns: defineMessage<{ readonly count: number | bigint }>({
    defaultMessage:
      '{count, plural, one {Delete column} other {Delete # columns}}',
  }),
}

export const hints = defineMessages<{
  readonly linesClick: { readonly b: MessageTag }
  readonly linesDrag: { readonly b: MessageTag }
  readonly rowsClick: { readonly b: MessageTag }
  readonly rowsDrag: { readonly b: MessageTag }
  readonly columnsClick: { readonly b: MessageTag }
  readonly columnsDrag: { readonly b: MessageTag }
  readonly bothClick: { readonly b: MessageTag }
  readonly bothDrag: { readonly b: MessageTag }
  readonly borderClick: { readonly b: MessageTag }
  readonly borderDrag: { readonly b: MessageTag }
  readonly insertClick: { readonly b: MessageTag }
}>({
  linesClick: { defaultMessage: '<b>Click</b> to open the menu' },
  linesDrag: { defaultMessage: '<b>Drag</b> to move' },
  rowsClick: { defaultMessage: '<b>Click</b> to add a new row' },
  rowsDrag: { defaultMessage: '<b>Drag</b> to add or remove rows' },
  columnsClick: { defaultMessage: '<b>Click</b> to add a new column' },
  columnsDrag: { defaultMessage: '<b>Drag</b> to add or remove columns' },
  bothClick: { defaultMessage: '<b>Click</b> to add a new row and column' },
  bothDrag: {
    defaultMessage: '<b>Drag</b> to add or remove rows and columns',
  },
  borderClick: { defaultMessage: '<b>Click</b> to select the column' },
  borderDrag: { defaultMessage: '<b>Drag</b> to resize' },
  insertClick: { defaultMessage: '<b>Click</b> to add a block' },
})

/** The labels of the cell colors every site has. */
export const colorNames = defineMessages({
  Gray: { defaultMessage: 'Gray' },
  Brown: { defaultMessage: 'Brown' },
  Orange: { defaultMessage: 'Orange' },
  Yellow: { defaultMessage: 'Yellow' },
  Green: { defaultMessage: 'Green' },
  Blue: { defaultMessage: 'Blue' },
  Purple: { defaultMessage: 'Purple' },
  Pink: { defaultMessage: 'Pink' },
  Red: { defaultMessage: 'Red' },
})
