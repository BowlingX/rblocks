/** Rules that tables in an editor break on purpose. */
export const TABLE_A11Y = {
  config: {
    rules: [
      // The caret scrolls a wide table by keyboard.
      { id: 'scrollable-region-focusable', enabled: false },
      // A new table's cells are empty.
      { id: 'empty-table-header', enabled: false },
    ],
  },
}
