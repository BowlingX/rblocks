'use client'

import { type FormatDateOptions, useIntl } from 'react-intl'

import type { CellContext } from '#ui/data-grid'

import { DATETIME_DISPLAY_FORMAT } from '#utils/format-datetime.js'

/** Cell for `accessorFn` date columns in the viewer's timezone: compact inline, the full datetime on hover. */
export function createDateCell(compactFormat: FormatDateOptions) {
  return function DateCell<TData extends object>({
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
        {intl.formatDate(value, compactFormat)}
      </time>
    )
  }
}
