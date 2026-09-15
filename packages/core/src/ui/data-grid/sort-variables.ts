import type { SortingState } from './table-features.js'

/** Server-side sort arguments from the grid's sorting state: the first known column, else the fallback. */
export function sortVariables<Sort extends string>(
  sorting: SortingState,
  ids: readonly Sort[],
  fallback: Sort,
) {
  const [first] = sorting
  const sort =
    first && (ids as readonly string[]).includes(first.id)
      ? (first.id as Sort)
      : fallback
  return { sort, desc: first ? first.desc : true }
}
