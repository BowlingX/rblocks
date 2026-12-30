import * as z from 'zod'

import { isCellColor } from './cell-color.js'

/** HTML's own limit for `colspan`. */
const MAX_SPAN = 1000

const spanSchema = z.int().min(1).max(MAX_SPAN).nullish()

/** What a stored table cell may carry; the editor and the renderers drop the rest without a word. */
export const tableCellAttrsSchema = z
  .strictObject({
    colspan: spanSchema,
    rowspan: spanSchema,
    colwidth: z.array(z.number().nonnegative().nullable()).nullish(),
    align: z.enum(['left', 'center', 'right']).nullish(),
    background: z
      .string()
      .refine(isCellColor, { error: 'Enter a CSS color.' })
      .nullish(),
  })
  .refine(
    ({ colspan, colwidth }) => !colwidth || colwidth.length === (colspan ?? 1),
    {
      path: ['colwidth'],
      error: 'List one width in pixels per column the cell spans.',
    },
  )
