import * as z from 'zod'

/** Cursor paging inputs shared by the list tools. */
export const PAGE_INPUT = {
  limit: z.number().int().min(1).max(100).default(25),
  cursor: z.string().optional().describe('`nextCursor` of the previous page.'),
}

interface PageInfo {
  hasNextPage: boolean
  endCursor?: string | null
}

/** The cursor of the next page, or null on the last one. */
export function nextCursorOf(pageInfo: PageInfo | null | undefined) {
  return pageInfo?.hasNextPage ? (pageInfo.endCursor ?? null) : null
}
