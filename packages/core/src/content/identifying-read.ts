import { isPlainObject } from 'es-toolkit'

/** Whether `where` names one item by one of `keys`, as a string or `{ eq }`, with only conditions on `allow` beside it. */
export function identifyingRead(
  where: unknown,
  keys: ReadonlySet<string>,
  allow: ReadonlySet<string> = new Set(),
) {
  if (!isPlainObject(where)) return false
  const entries = Object.entries(where).filter(([key]) => !allow.has(key))
  const [entry] = entries
  if (!entry || entries.length > 1 || !keys.has(entry[0])) return false
  const condition: unknown = entry[1]
  const value =
    isPlainObject(condition) && Object.keys(condition).length === 1
      ? condition['eq']
      : condition
  return typeof value === 'string'
}
