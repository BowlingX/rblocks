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
