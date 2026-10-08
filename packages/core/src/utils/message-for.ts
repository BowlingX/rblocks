import type { TypedMessageDescriptor } from 'react-intl'

/** The argument-free message stored under `key`; undefined for unknown codes and inherited keys. */
export function messageFor(
  catalog: Readonly<Record<string, TypedMessageDescriptor>>,
  key: string | null | undefined,
) {
  return key != null && Object.hasOwn(catalog, key) ? catalog[key] : undefined
}
