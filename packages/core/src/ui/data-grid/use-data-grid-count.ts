'use client'

import { useMemo } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

/** A `count` for `DataGrid.Root` worded by a plural message with a `count` argument. */
export function useDataGridCount(
  message: MessageDescriptor,
  total?: number | null,
  loaded?: number,
) {
  const intl = useIntl()
  return useMemo(
    () => ({
      label: (count: number) => intl.formatMessage(message, { count }),
      total,
      loaded,
    }),
    [intl, message, total, loaded],
  )
}
