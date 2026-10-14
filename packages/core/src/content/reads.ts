import type { PagingArgs } from './paging.js'

import { iteratePages, PAGE_MAX, type Page } from './page.js'

type ReadArgs = Pick<PagingArgs, 'where' | 'first' | 'after'>

/** `findOne`, `get`, `iterate` and `for await` over a `find`; typed per content kind by its caller. */
export function pagedReads(find: (args: ReadArgs) => Promise<Page<unknown>>) {
  const findOne = async (args: ReadArgs = {}) =>
    (await find({ ...args, first: 1 })).items[0] ?? null
  const iterate = (args: ReadArgs = {}) =>
    iteratePages((after) =>
      find({ ...args, after, first: args.first ?? PAGE_MAX }),
    )
  return {
    findOne,
    get: (id: string) => findOne({ where: { $id: id } }),
    iterate,
    [Symbol.asyncIterator]: () => iterate(),
  }
}
