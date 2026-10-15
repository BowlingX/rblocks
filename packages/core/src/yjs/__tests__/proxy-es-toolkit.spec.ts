// oxlint-disable-next-line no-restricted-imports -- exercises es-toolkit itself against the proxies
import { get, set } from 'es-toolkit/compat'
import { expect, test } from 'vitest'

import { createYMapProxy } from '../proxy/index.js'
import { config, doc, setupProxyTests } from './proxy-test-setup.js'

setupProxyTests()

type TextSchemaProps = {
  content: string
  tag: string
  foo: string[]
  blub: {
    bar: string
    baz: number
    xyz: { qux: string[] }[]
  }
}

test('should update nested values via set() preserving siblings', () => {
  const ymap = doc.getMap('estoolkit1')
  const proxy = createYMapProxy<TextSchemaProps>(ymap, config)

  proxy.blub = {
    bar: 'Test',
    baz: 12222,
    xyz: [{ qux: ['abc'] }, { qux: ['sa', 's'] }],
  }

  // Update string
  set(proxy, ['blub', 'bar'], 'Updated')
  expect(proxy.blub.bar).toBe('Updated')

  // Update number
  set(proxy, ['blub', 'baz'], 999)
  expect(proxy.blub.baz).toBe(999)

  // Critical: nested arrays must still be intact
  expect(proxy.blub.xyz.length).toBe(2)
  expect(proxy.blub.xyz[0]!.qux[0]).toBe('abc')
  expect(proxy.blub.xyz[1]!.qux[1]).toBe('s')
})

test('should handle set() with numeric array indices', () => {
  const ymap = doc.getMap('estoolkit2')
  const proxy = createYMapProxy<TextSchemaProps>(ymap, config)

  proxy.blub = { bar: 'Test', baz: 100, xyz: [{ qux: ['a', 'b', 'c'] }] }

  // Update with string indices
  set(proxy, ['blub', 'xyz', '0', 'qux', '0'], 'modified-string')
  expect(proxy.blub.xyz[0]!.qux[0]).toBe('modified-string')

  // Update with numeric indices
  set(proxy, ['blub', 'xyz', 0, 'qux', 1], 'modified-number')
  expect(proxy.blub.xyz[0]!.qux[1]).toBe('modified-number')

  // Add new element beyond current length
  set(proxy, ['blub', 'xyz', 0, 'qux', 3], 'd')
  expect(proxy.blub.xyz[0]!.qux.length).toBe(4)
})

test('should handle sequential updates (typing simulation)', () => {
  const ymap = doc.getMap('estoolkit3')
  const proxy = createYMapProxy<TextSchemaProps>(ymap, config)

  proxy.blub = { bar: '', baz: 0, xyz: [{ qux: ['test'] }] }

  // Simulate typing character by character
  for (const text of ['H', 'He', 'Hel', 'Hello']) {
    set(proxy, ['blub', 'bar'], text)

    // Verify nested arrays preserved after each keystroke
    expect(proxy.blub.xyz[0]!.qux[0]).toBe('test')
    expect(proxy.blub.bar).toBe(text)
  }

  const final = proxy.toJSON()
  expect(final.blub.bar).toBe('Hello')
  expect(final.blub.xyz.map((item) => item.qux)).toEqual([['test']])
})

test('should work with get() and set() together', () => {
  const ymap = doc.getMap('estoolkit4')
  const proxy = createYMapProxy<TextSchemaProps>(ymap, config)

  proxy.blub = { bar: 'Test', baz: 100, xyz: [{ qux: ['abc'] }] }

  // Read via get(), modify, write via set()
  const current = get(proxy, ['blub', 'bar']) as string
  set(proxy, ['blub', 'bar'], `${current}!`)

  expect(proxy.blub.bar).toBe('Test!')
})
