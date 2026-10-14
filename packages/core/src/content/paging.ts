import type * as z from 'zod'

import { PAGE_MAX } from './page.js'

export interface PagingArgs {
  where?: object
  orderBy?: string | null
  direction?: 'asc' | 'desc'
  search?: string
  first?: number
  after?: string | null
  offset?: number
}

function pageWindow({
  first = 50,
  search,
  orderBy,
}: Pick<PagingArgs, 'first' | 'search' | 'orderBy'>) {
  const size = Math.min(Math.max(first, 1), PAGE_MAX)
  const paged = !(search && !orderBy)
  return {
    first: size,
    paged,
    read: paged ? Math.min(size + 1, PAGE_MAX) : size,
  }
}

export const whereVariable = (where: object | undefined) =>
  where && Object.keys(where).length > 0 ? where : null

export const orderVariables = (
  args: Pick<PagingArgs, 'orderBy' | 'direction'>,
) => ({
  sort: args.orderBy ?? null,
  desc: args.direction === 'desc',
})

/** The filter, order and window variables of a page read; one row more than `first`, to tell whether another page follows. */
export function pagingVariables(args: PagingArgs) {
  return {
    filter: whereVariable(args.where),
    ...orderVariables(args),
    after: args.after ?? null,
    offset: args.offset ?? null,
    first: pageWindow(args).read,
  }
}

function cursorAfter<R>(
  rows: readonly R[],
  first: number,
  idOf: (row: R) => string,
) {
  const last = rows[Math.min(rows.length, first) - 1]
  const more = rows.length > first || rows.length === PAGE_MAX
  return more && last ? idOf(last) : null
}

/** The page `rows` show as items, skipping rows `toItem` drops, and the cursor of the next page. */
export function pageItems<R, I>(
  rows: readonly R[],
  args: Pick<PagingArgs, 'first' | 'search' | 'orderBy'>,
  toItem: (row: R) => I | null,
  idOf: (row: R) => string,
) {
  const { first, paged } = pageWindow(args)
  return {
    items: rows.slice(0, first).flatMap((row) => toItem(row) ?? []),
    nextCursor: paged ? cursorAfter(rows, first, idOf) : null,
  }
}

export const warnInvalid =
  (label: string) => (id: string, error: z.ZodError) => {
    console.warn(
      `[rblocks] ${label}: item ${id} no longer fits the schema and is skipped.`,
      error.issues,
    )
  }
