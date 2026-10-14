/** One page of a listing; `nextCursor` is null on the last page. */
export interface Page<T> {
  items: T[]
  nextCursor: string | null
}

export async function* iteratePages<T>(
  load: (after: string | null) => Promise<Page<T>>,
) {
  let after: string | null = null
  do {
    // oxlint-disable-next-line no-await-in-loop
    const page: Page<T> = await load(after)
    yield* page.items
    after = page.nextCursor
  } while (after !== null)
}

export const PAGE_MAX = 500
