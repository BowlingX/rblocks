import {
  type Option,
  type OptionGroup,
  type Options,
  isOptionGroup,
} from '#ui/form/options.js'

export interface BaseUIGroup<V> {
  value: string
  items: Option<V, string>[]
}

export interface CreatableEntry<V> extends Option<V, string> {
  creatable: true
}

export function isCreatableEntry<V>(
  item: Option<V, string>,
): item is CreatableEntry<V> {
  return 'creatable' in item && item.creatable === true
}

/**
 * Convert grouped/flat options into base-ui Combobox group shape, coalescing
 * consecutive ungrouped options under an empty-label group.
 */
export function toBaseUIGroups<V>(options: readonly Options<V, string>[]) {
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

/**
 * Merge resolved (initial-value) options ahead of search results, dropping
 * resolved entries already present in the search results.
 */
export function mergeComboboxOptions<V>(
  searchResults: readonly Options<V, string>[],
  resolved: readonly Option<V, string>[],
) {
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

const unlessPicked = <V>(
  option: Option<V, string>,
  picked: ReadonlySet<V>,
): Option<V, string> =>
  picked.has(option.value) || option.disabled
    ? option
    : { ...option, disabled: true }

const groupUnlessPicked = <V>(
  group: OptionGroup<V, string>,
  picked: ReadonlySet<V>,
): OptionGroup<V, string> => ({
  ...group,
  options: group.options.map((option) => unlessPicked(option, picked)),
})

/** `options` with every option outside `picked` disabled, e.g. while a list holds as many values as it may. */
export const disableUnpicked = <V>(
  options: readonly Options<V, string>[],
  picked: ReadonlySet<V>,
) =>
  options.map((option) =>
    isOptionGroup(option)
      ? groupUnlessPicked(option, picked)
      : unlessPicked(option, picked),
  )
