import type * as Y from 'yjs'

const proxyToTarget = new WeakMap<object, Y.Map<unknown>>()

export function registerProxyTarget(proxy: object, target: Y.Map<unknown>) {
  proxyToTarget.set(proxy, target)
}

export function getYTarget(value: unknown): Y.Map<unknown> | undefined {
  if (value === null || typeof value !== 'object') return undefined
  return proxyToTarget.get(value)
}
