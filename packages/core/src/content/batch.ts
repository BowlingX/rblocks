import { isTransientRequestError } from '#cms/execute-graphql.js'
import { canonicalJson } from '#utils/canonical-json'

async function readTogether<Q, G, P>(
  queries: readonly Q[],
  group: G,
  read: (queries: readonly Q[], group: G) => Promise<P[]>,
  readOne: (query: Q) => Promise<P>,
): Promise<PromiseSettledResult<P>[]> {
  try {
    return (await read(queries, group)).map((value) => ({
      status: 'fulfilled',
      value,
    }))
  } catch (error) {
    if (!isTransientRequestError(error)) {
      return Promise.allSettled(queries.map((query) => readOne(query)))
    }
    return queries.map(() => ({ status: 'rejected', reason: error }))
  }
}

/** Settles every query in order: queries of one `groupOf` value are read together by `read`; after an answered failure each is read alone with `readOne`, so only failing ones fail, and a query whose group throws is rejected alone. */
export async function readGrouped<Q, G, P>(
  queries: readonly Q[],
  groupOf: (query: Q) => G,
  read: (queries: readonly Q[], group: G) => Promise<P[]>,
  readOne: (query: Q) => Promise<P>,
) {
  const settled: PromiseSettledResult<P>[] = []
  const groups = new Map<string, { group: G; indexes: number[] }>()
  for (const [index, query] of queries.entries()) {
    try {
      const group = groupOf(query)
      const key = canonicalJson(group)
      const entry = groups.get(key) ?? { group, indexes: [] }
      entry.indexes.push(index)
      groups.set(key, entry)
    } catch (reason) {
      settled[index] = { status: 'rejected', reason }
    }
  }
  await Promise.all(
    [...groups.values()].map(async ({ group, indexes }) => {
      const pages = await readTogether(
        indexes.map((index) => queries[index]!),
        group,
        read,
        readOne,
      )
      for (const [position, index] of indexes.entries()) {
        settled[index] = pages[position]!
      }
    }),
  )
  return settled
}
