'use client'

import { useIntl } from 'react-intl'

import type { CellContext } from '#ui/data-grid'

import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

/** Cell for `accessorFn` date columns in the viewer's timezone: the day, with the time on hover. */
export function DateCell<TData extends object>({
  getValue,
}: CellContext<TData, unknown>) {
  const intl = useIntl()
  const value = getValue<string | null | undefined>()
  if (!value) return null
  return (
    <time
      dateTime={value}
      title={intl.formatDate(value, DATETIME_DISPLAY_FORMAT)}
    >
      {intl.formatDate(value, { dateStyle: 'medium' })}
    </time>
  )
}

/** Like {@link DateCell}, with the time inline. */
export function DateTimeCell<TData extends object>({
  getValue,
}: CellContext<TData, unknown>) {
  const intl = useIntl()
  const value = getValue<string | null | undefined>()
  if (!value) return null
  return (
    <time dateTime={value}>
      {intl.formatDate(value, DATETIME_DISPLAY_FORMAT)}
    </time>
  )
}
