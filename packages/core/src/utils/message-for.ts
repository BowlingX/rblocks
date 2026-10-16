import type { TypedMessageDescriptor } from 'react-intl'

import { ownValue } from './own-value.js'

/** The argument-free message stored under `key`; undefined for unknown codes and inherited keys. */
export function messageFor(
  catalog: Readonly<Record<string, TypedMessageDescriptor>>,
  key: string | null | undefined,
) {
  return ownValue(catalog, key)
}
