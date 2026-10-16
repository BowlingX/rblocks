/** `record[key]` when `key` is an own property; undefined for missing and inherited keys such as `constructor`. */
export function ownValue<
  R extends Readonly<Record<string, unknown>>,
  K extends string,
>(record: R | null | undefined, key: K | null | undefined) {
  return record != null && key != null && Object.hasOwn(record, key)
    ? record[key]
    : undefined
}
