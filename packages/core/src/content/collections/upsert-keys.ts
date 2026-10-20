import { get } from 'es-toolkit/compat'

import { isItemReference } from '#fields/reference/helpers.js'

/** The text an upsert key matches: a string, or the id of an item reference; null for anything else. */
export function upsertKeyText(value: unknown) {
  if (typeof value === 'string') return value
  return isItemReference(value) ? value.id : null
}

const flatCopy = (value: string) => ` ${value}`.slice(1)

function firstHolder() {
  const seen = new Map<string, number>()
  return (text: string, index: number) => {
    const first = seen.get(text)
    if (first === undefined) seen.set(flatCopy(text), index)
    return first
  }
}

/** Checks the values of one unique field across a batch in order: a value no earlier entry, named by `label`, holds. The upsert key also needs a value. */
function uniqueValueCheck(
  label: (index: number) => string,
  { upsertKey = false } = {},
) {
  const holder = firstHolder()
  return (value: unknown, index: number) => {
    const text = upsertKeyText(value)
    if (text === null) {
      return upsertKey ? 'Needs a value: it is the upsert key' : null
    }
    const first = holder(text, index)
    return first === undefined
      ? null
      : `Repeats the ${upsertKey ? 'key' : 'value'} of ${label(first)}`
  }
}

/** Checks the upsert keys of a batch in order: a key needs a value that no earlier entry, named by `label`, holds. */
export const upsertKeyCheck = (label: (index: number) => string) =>
  uniqueValueCheck(label, { upsertKey: true })

interface RepeatFields {
  uniqueKeys: readonly string[]
  parentField?: string | null
  slugField?: string | null
}

function slugPathCheck(
  { parentField, slugField }: RepeatFields,
  label: (index: number) => string,
  upsertKey: string | undefined,
) {
  if (!parentField || !slugField) return () => []
  const holder = firstHolder()
  return (data: Record<string, unknown>, index: number) => {
    const [parent, slug] = [data[parentField], data[slugField]]
    if (typeof slug !== 'string') return []
    if (parent === undefined && upsertKey !== undefined) return []
    const first = holder(JSON.stringify([upsertKeyText(parent), slug]), index)
    return first === undefined
      ? []
      : [
          {
            key: slugField,
            message: `Repeats the slug path of ${label(first)}`,
          },
        ]
  }
}

/**
 * Checks a batch in order for the unique values and, in a tree, the sibling slug paths an entry repeats from an
 * earlier one, named by `label`. With `upsertKey` that key also needs a value, and an entry leaving out its parent
 * keeps the stored one, so its slug path is not checked.
 */
export function repeatCheck(
  fields: RepeatFields,
  label: (index: number) => string,
  { upsertKey }: { upsertKey?: string } = {},
) {
  const checks = fields.uniqueKeys.map(
    (key) =>
      [key, uniqueValueCheck(label, { upsertKey: key === upsertKey })] as const,
  )
  const slugPaths = slugPathCheck(fields, label, upsertKey)
  return (data: Record<string, unknown>, index: number) => [
    ...checks.flatMap(([key, check]) => {
      const value: unknown = get(data, key)
      const message = value === undefined ? null : check(value, index)
      return message ? [{ key, message }] : []
    }),
    ...slugPaths(data, index),
  ]
}
