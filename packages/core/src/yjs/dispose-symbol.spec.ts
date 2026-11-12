import { expect, it } from 'vitest'

import { defineDisposeSymbols } from './dispose-symbol.js'

it('defines the symbols a runtime lacks', () => {
  const target: { dispose?: symbol; asyncDispose?: symbol } = {}
  defineDisposeSymbols(target)
  expect(target).toEqual({
    dispose: Symbol.for('Symbol.dispose'),
    asyncDispose: Symbol.for('Symbol.asyncDispose'),
  })
})

it('keeps the symbols a runtime has', () => {
  const own = { dispose: Symbol('own'), asyncDispose: Symbol('own async') }
  const target = { ...own }
  defineDisposeSymbols(target)
  expect(target).toEqual(own)
})
