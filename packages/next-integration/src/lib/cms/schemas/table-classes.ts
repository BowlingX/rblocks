import type { RichTextNodeClasses } from '@rblocks/core/schema'

// Cells hold paragraphs, and `prose` styles header cells only in a `thead`.
const cell = 'border border-navy/15 px-4 py-2 align-top [&_:is(p,ul,ol)]:my-1'

/** For tables in a `prose` wrapper. */
export const tableClasses: RichTextNodeClasses = {
  table: 'my-2!',
  tableHeader: `${cell} bg-linen font-semibold`,
  tableCell: cell,
}
