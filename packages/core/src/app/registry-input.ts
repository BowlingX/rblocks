import type { IntlShape } from 'react-intl'

export interface RegistryFactoryContext {
  intl: IntlShape
}

export type RegistryInput<T> = T | ((ctx: RegistryFactoryContext) => T)

export function resolveRegistryInput<T>(
  input: RegistryInput<T>,
  ctx: RegistryFactoryContext,
): T {
  return typeof input === 'function'
    ? (input as (ctx: RegistryFactoryContext) => T)(ctx)
    : input
}
