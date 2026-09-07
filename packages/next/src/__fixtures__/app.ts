import { defineApp } from '../define.js'

export const resolve = () => Promise.resolve([])

export function defineTestApp(
  options: Partial<Parameters<typeof defineApp>[0]> = {},
) {
  return defineApp({
    componentRegistry: {},
    documentTypeRegistry: {},
    resolve,
    ...options,
  })
}
