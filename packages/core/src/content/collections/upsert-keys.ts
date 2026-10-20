import { isItemReference } from '#fields/reference/helpers.js'

/** The text an upsert key matches: a string, or the id of an item reference; null for anything else. */
export function upsertKeyText(value: unknown) {
  if (typeof value === 'string') return value
  return isItemReference(value) ? value.id : null
}

const flatCopy = (value: string) => ` ${value}`.slice(1)

/** Checks the upsert keys of a batch in order: a key needs a value that no earlier entry, named by `label`, holds. */
export function upsertKeyCheck(label: (index: number) => string) {
  const seen = new Map<string, number>()
  return (value: unknown, index: number) => {
    const text = upsertKeyText(value)
    if (text === null) return 'Needs a value: it is the upsert key'
    const first = seen.get(text)
    if (first !== undefined) return `Repeats the key of ${label(first)}`
    seen.set(flatCopy(text), index)
    return null
  }
}
