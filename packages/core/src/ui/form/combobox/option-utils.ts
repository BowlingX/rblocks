import { type Option, type Options, isOptionGroup } from '#ui/form/options.js'

export interface BaseUIGroup<V> {
  value: string
  items: Option<V, string>[]
}

/**
 * Convert grouped/flat options into base-ui Combobox group shape, coalescing
 * consecutive ungrouped options under an empty-label group.
 */
export function toBaseUIGroups<V>(
  options: readonly Options<V, string>[],
): BaseUIGroup<V>[] {
  const result: BaseUIGroup<V>[] = []
  for (const opt of options) {
    if (isOptionGroup(opt)) {
      result.push({ value: opt.groupLabel, items: [...opt.options] })
    } else {
      const last = result.at(-1)
      if (last && last.value === '') {
        last.items.push(opt)
      } else {
        result.push({ value: '', items: [opt] })
      }
    }
  }
  return result
}

export function valuesToItems<V>(
  values: V[],
  flatItems: Option<V, string>[],
): Option<V, string>[] {
  return values
    .map((v) => flatItems.find((item) => item.value === v))
    .filter((item): item is Option<V, string> => item != null)
}

/**
 * Merge resolved (initial-value) options ahead of search results, dropping
 * resolved entries already present in the search results.
 */
export function mergeComboboxOptions<V>(
  searchResults: readonly Options<V, string>[],
  resolved: readonly Option<V, string>[],
): readonly Options<V, string>[] {
  if (resolved.length === 0) return searchResults
  if (searchResults.length === 0) return resolved

  const searchValues = new Set<V>()
  for (const opt of searchResults) {
    if (isOptionGroup(opt)) {
      for (const o of opt.options) searchValues.add(o.value)
    } else {
      searchValues.add(opt.value)
    }
  }

  const missing = resolved.filter((r) => !searchValues.has(r.value))
  if (missing.length === 0) return searchResults

  return [...missing, ...searchResults]
}
