import * as z from 'zod'

import type { IndexFlag, WithIndex } from '../indexed.js'
import type { DateFieldMeta } from '../types.js'

import { indexedField } from './register.js'

type DateMeta<TIndex extends IndexFlag> = WithIndex<
  Omit<DateFieldMeta, 'widget'>,
  TIndex
>

/**
 * Rejects values before `minDate` or after `maxDate` with zod's range issues. Each bound goes in as its ISO string,
 * which zod's locales print with `toString()`.
 */
function withinDates<T extends z.ZodType<string>>(
  schema: T,
  { minDate, maxDate }: Pick<DateFieldMeta, 'minDate' | 'maxDate'> = {},
) {
  if (minDate === undefined && maxDate === undefined) return schema
  return schema.check((ctx) => {
    const time = Date.parse(ctx.value)
    if (minDate !== undefined && time < Date.parse(minDate)) {
      ctx.issues.push({
        code: 'too_small',
        origin: 'date',
        minimum: minDate as unknown as number,
        inclusive: true,
        input: ctx.value,
      })
    }
    if (maxDate !== undefined && time > Date.parse(maxDate)) {
      ctx.issues.push({
        code: 'too_big',
        origin: 'date',
        maximum: maxDate as unknown as number,
        inclusive: true,
        input: ctx.value,
      })
    }
  })
}

export function dateField<const TIndex extends IndexFlag = undefined>(
  meta?: DateMeta<TIndex>,
) {
  const dateMeta = { ...meta, widget: 'date' as const }
  return indexedField<z.ZodISODate, TIndex, string | Date>(
    withinDates(z.iso.date(), meta),
    dateMeta,
  )
}

/** Accepts both the `Z` and the `+HH:MM` offset form; Postgraphile's Datetime scalar writes `timestamptz` with an offset. */
export function datetimeField<const TIndex extends IndexFlag = undefined>(
  meta?: DateMeta<TIndex>,
) {
  const datetimeMeta = { ...meta, widget: 'datetime' as const }
  return indexedField<z.ZodISODateTime, TIndex, string | Date>(
    withinDates(z.iso.datetime({ offset: true }), meta),
    datetimeMeta,
  )
}
