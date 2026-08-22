import { describe, expect, it } from 'vitest'

import { testRegistry } from '../__tests__/fixtures.js'
import { reachableComponentTypes } from './reachable-types.js'

describe('reachableComponentTypes', () => {
  it('returns every registry type when unrestricted', () => {
    expect(reachableComponentTypes(testRegistry, null)).toEqual(
      new Set(Object.keys(testRegistry)),
    )
  })

  it('closes transitively over restricted slots and skips pseudo types', () => {
    expect(reachableComponentTypes(testRegistry, ['symbolSlot'])).toEqual(
      new Set(['symbolSlot', 'text']),
    )
  })

  it('treats a reachable unrestricted slot as opening the whole registry', () => {
    expect(reachableComponentTypes(testRegistry, ['stack'])).toEqual(
      new Set(Object.keys(testRegistry)),
    )
  })

  it('ignores types missing from the registry', () => {
    expect(reachableComponentTypes(testRegistry, ['ghost', 'text'])).toEqual(
      new Set(['text']),
    )
  })
})
