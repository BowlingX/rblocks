import { isItemReference } from '#fields/reference/helpers.js'

/** The text an upsert key matches: a string, or the id of an item reference; null for anything else. */
export function upsertKeyText(value: unknown) {
  if (typeof value === 'string') return value
  return isItemReference(value) ? value.id : null
}

const flatCopy = (value: string) => ` ${value}`.slice(1)

/** Checks the values of one unique field across a batch in order: a value no earlier entry, named by `label`, holds. The upsert key also needs a value. */
export function uniqueValueCheck(
  label: (index: number) => string,
  { upsertKey = false } = {},
) {
  const seen = new Map<string, number>()
  return (value: unknown, index: number) => {
    const text = upsertKeyText(value)
    if (text === null) {
      return upsertKey ? 'Needs a value: it is the upsert key' : null
    }
    const first = seen.get(text)
    if (first !== undefined) {
      return `Repeats the ${upsertKey ? 'key' : 'value'} of ${label(first)}`
    }
    seen.set(flatCopy(text), index)
    return null
  }
}

/** Checks the upsert keys of a batch in order: a key needs a value that no earlier entry, named by `label`, holds. */
export const upsertKeyCheck = (label: (index: number) => string) =>
  uniqueValueCheck(label, { upsertKey: true })
