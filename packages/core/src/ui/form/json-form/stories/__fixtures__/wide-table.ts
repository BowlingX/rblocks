import { pm } from '#tiptap/__fixtures__/pm-builder.js'

const WEEKS = Array.from({ length: 20 }, (_, index) => `Week ${index + 1}`)

/** A table wider than any window it is edited in. */
export const WIDE_TABLE = pm.doc(
  pm.p('Nights booked in each house.'),
  pm.table(
    WEEKS,
    WEEKS.map(() => '7'),
  ),
)
