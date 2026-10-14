import { describe, expect, it } from 'vitest'

import { resolvePreview } from './preview-resolution.js'

const AT = '2031-12-15T12:00:00.000Z'

const BASE = {
  at: null,
  template: false,
  selectedVariantId: 'selected',
  activeAtDateId: 'active',
  draftAtDateId: 'scheduled',
}

describe('resolvePreview', () => {
  it('reads the selected draft variant, pinned, while unlocked', () => {
    const result = resolvePreview({ ...BASE, source: 'draft' })
    expect(result.read).toEqual({
      context: { at: null, variants: ['selected'] },
      published: false,
      publishedSymbols: false,
    })
  })

  it('lets the draft rule pick at a simulated date, without pins', () => {
    const result = resolvePreview({ ...BASE, source: 'draft', at: AT })
    expect(result.read).toEqual({
      context: { at: AT },
      published: false,
      publishedSymbols: false,
    })
    expect(result.resolvedVariantId).toBe('scheduled')
  })

  it('reads the draft root with published symbols for templates in live mode', () => {
    const result = resolvePreview({ ...BASE, source: 'live', template: true })
    expect(result.read).toEqual({
      context: { at: null, variants: ['selected'] },
      published: false,
      publishedSymbols: true,
    })
  })

  it('reads live content at the simulated date in live mode', () => {
    const result = resolvePreview({ ...BASE, source: 'live', at: AT })
    expect(result.read).toEqual({
      context: { at: AT },
      published: true,
      publishedSymbols: false,
    })
    expect(result.resolvedVariantId).toBe('active')
  })
})
