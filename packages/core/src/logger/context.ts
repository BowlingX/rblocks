import { AsyncLocalStorage } from 'node:async_hooks'

const key = Symbol.for('@rblocks/log-context')
const shared = globalThis as typeof globalThis & {
  [key]?: AsyncLocalStorage<Record<string, unknown>>
}
const storage = (shared[key] ??= new AsyncLocalStorage<
  Record<string, unknown>
>())

export const logContext = () => storage.getStore() ?? {}

export function withLogContext<T>(
  fields: Record<string, unknown>,
  run: () => T,
): T {
  return storage.run({ ...logContext(), ...fields }, run)
}
