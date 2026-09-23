'use client'

import { useMemo } from 'react'

import { type MessageDescriptor, useIntl } from 'react-intl'

import type { DataGridCount } from './data-grid-footer.js'

/** A `count` for `DataGrid.Root` worded by a plural message with a `count` argument. */
export function useDataGridCount(
  message: MessageDescriptor,
  total?: number | null,
  loaded?: number,
): DataGridCount {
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
