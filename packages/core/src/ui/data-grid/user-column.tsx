'use client'

import type { ComponentProps } from 'react'

import type { CellContext, ColumnDef } from '@tanstack/react-table'

import { UserBadge } from '#ui/layout/user-badge'

interface UserColumnOptions<TData> {
  /** Column id. */
  id: string
  /** Column header label. */
  header: string
  /** Fixed column width; omit for a flexible column. */
  size?: number
  /** Resolves the user profile to render for a row. */
  user: (row: TData) => ComponentProps<typeof UserBadge>['user']
  /** Resolves a fallback label (e.g. a raw id) when the profile is unresolved. */
  fallbackLabel?: (row: TData) => string | null | undefined
}

/** A data-grid column that renders a referenced user's avatar and name. */
export function createUserColumn<TData>({
  id,
  header,
  size,
  user,
  fallbackLabel,
}: UserColumnOptions<TData>): ColumnDef<TData, unknown> {
  return {
    id,
    header,
    size,
    enableSorting: false,
    cell: ({ row }: CellContext<TData, unknown>) => (
      <UserBadge
        user={user(row.original)}
        fallbackLabel={fallbackLabel?.(row.original)}
      />
    ),
  }
}
