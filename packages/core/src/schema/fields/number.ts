import * as z from 'zod'

import type { Indexed, IndexFlag, WithIndex } from '../indexed.js'
import type { NumberFieldMeta, SliderFieldMeta } from '../types.js'

import { indexedField } from './register.js'

export function numberField<const TIndex extends IndexFlag = undefined>(
  meta?:
    | WithIndex<NumberFieldMeta, TIndex>
    | WithIndex<SliderFieldMeta, TIndex>,
): Indexed<z.ZodNumber, TIndex, number> {
  if (meta?.widget !== 'slider') return indexedField(z.number(), meta)
  const { min, max, step, ...rest } = meta
  const bounded = z.number().min(min).max(max)
  return indexedField(
    step === undefined ? bounded : bounded.multipleOf(step),
    rest,
  )
}
