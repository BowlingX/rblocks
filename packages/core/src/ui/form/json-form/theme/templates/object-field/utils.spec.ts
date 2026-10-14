import { describe, expect, it } from 'vitest'

import { classifyProperty } from './utils.js'

describe('classifyProperty', () => {
  it('routes external fields to their own collapsible', () => {
    expect(
      classifyProperty({ type: 'object' }, { 'ui:field': 'ExternalField' }),
    ).toBe('collapsible')
  })

  it('keeps custom fields and widgets inline', () => {
    expect(classifyProperty({ type: 'object' }, { 'ui:field': 'Custom' })).toBe(
      'primitive',
    )
    expect(
      classifyProperty(
        { type: 'array' },
        { 'ui:widget': 'CustomControlWidget' },
      ),
    ).toBe('primitive')
    expect(
      classifyProperty({ type: 'array' }, { 'ui:widget': 'LookupWidget' }),
    ).toBe('primitive')
  })

  it('collapses nested objects unless marked plain', () => {
    expect(classifyProperty({ type: 'object' })).toBe('collapsible')
    expect(
      classifyProperty({ type: 'object' }, { 'ui:options': { plain: true } }),
    ).toBe('primitive')
  })

  it('separates arrays but keeps unique-item arrays inline', () => {
    expect(classifyProperty({ type: 'array' })).toBe('framed')
    expect(classifyProperty({ type: 'array', uniqueItems: true })).toBe(
      'primitive',
    )
  })

  it('falls back to primitive without a usable schema', () => {
    expect(classifyProperty(null)).toBe('primitive')
    expect(classifyProperty('string')).toBe('primitive')
  })
})
