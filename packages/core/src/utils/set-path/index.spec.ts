import { expect, it } from 'vitest'

import { setPath } from './index.js'

it('writes nothing through a prototype key, whatever the path syntax', () => {
  setPath({}, 'constructor[prototype].polluted', 'yes')
  setPath({}, ['constructor', 'prototype', 'polluted'], 'yes')
  expect(Object.prototype).not.toHaveProperty('polluted')
})

it('creates own containers instead of descending into inherited objects or methods', () => {
  const inherited = { shared: { flag: false }, method() {} }
  const target = Object.create(inherited) as Record<string, unknown>

  setPath(target, 'shared.flag', true)
  setPath(target, 'method.call', 'x')
  setPath(target, 'items.0.title', 'first')

  expect(inherited.shared.flag).toBe(false)
  expect(inherited.method).not.toHaveProperty('call', 'x')
  expect({ ...target }).toEqual({
    shared: { flag: true },
    method: { call: 'x' },
    items: [{ title: 'first' }],
  })
})

it('refuses array writes to non-index keys or far past the end', () => {
  const target = { items: [1] }

  setPath(target, 'items.length', 5_000)
  setPath(target, 'items.5000', 9)
  setPath(target, ['items', 'extra'], 9)
  setPath(target, 'items.1', 2)

  expect(target.items).toEqual([1, 2])
})

it('leaves an equal own value untouched', () => {
  const writes: string[] = []
  const target = new Proxy<Record<string, unknown>>(
    { a: 1 },
    {
      set(object, key, value) {
        writes.push(String(key))
        object[String(key)] = value
        return true
      },
    },
  )

  setPath(target, 'a', 1)
  setPath(target, 'b', 2)

  expect(writes).toEqual(['b'])
})
