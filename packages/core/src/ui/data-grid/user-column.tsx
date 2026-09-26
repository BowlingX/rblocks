'use client'

import type { ComponentProps } from 'react'

import { UserBadge } from '#ui/user-badge'

import type { CellContext, ColumnDef, RowData } from './table-features.js'

interface UserColumnOptions<TData extends RowData> {
  /** Column id. */
  id: string
  /** Column header label. */
  header: string
  /** Column width. Defaults to 200. */
  size?: number
  /** Narrowest width when the column is the grid's fluid column. */
  minSize?: number
  /** Resolves the user profile to render for a row. */
  user: (row: TData) => ComponentProps<typeof UserBadge>['user']
  /** Resolves a fallback label (e.g. a raw id) when the profile is unresolved. */
  fallbackLabel?: (row: TData) => string | null | undefined
  /** Resolves a muted second line, e.g. the email address. */
  secondary?: (row: TData) => string | null | undefined
  /** Resolves the OAuth client the user acted through, shown when there is no second line. */
  via?: (row: TData) => string | null | undefined
  /** Sort key for the column; sorting stays off when omitted. */
  accessorFn?: (row: TData) => string | null | undefined
}

/** A data-grid column that renders a referenced user's avatar and name. */
export function createUserColumn<TData extends RowData>({
  id,
  header,
  size = 200,
  minSize,
  user,
  fallbackLabel,
  secondary,
  via,
  accessorFn,
}: UserColumnOptions<TData>): ColumnDef<TData, unknown> {
  return {
    id,
    header,
    size,
    minSize,
    ...(accessorFn ? { accessorFn } : {}),
    enableSorting: accessorFn !== undefined,
    cell: ({ row }: CellContext<TData, unknown>) => (
      <UserBadge
        user={user(row.original)}
        fallbackLabel={fallbackLabel?.(row.original)}
        secondary={secondary?.(row.original)}
        via={via?.(row.original)}
      />
    ),
  }
}
