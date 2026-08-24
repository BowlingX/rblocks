import { describe, expect, it } from 'vitest'

import { resolvePreview } from './preview-resolution.js'

const BASE = {
  at: null,
  template: false,
  selectedVariantId: 'selected',
  activeAtDateId: 'active',
  defaultVariantId: null,
  defaultVariantLoading: false,
}

describe('resolvePreview', () => {
  it('renders the selected draft variant while unlocked', () => {
    const result = resolvePreview({ ...BASE, source: 'draft' })
    expect(result.publishedRoot).toBe(false)
    expect(result.renderVariantId).toBe('selected')
    expect(result.resolving).toBe(false)
  })

  it('locks to the date-resolved variant in draft mode', () => {
    const result = resolvePreview({
      ...BASE,
      source: 'draft',
      at: '2031-12-15T12:00:00.000Z',
      defaultVariantId: 'christmas',
    })
    expect(result.renderVariantId).toBe('christmas')
    expect(result.resolvedVariantId).toBe('christmas')
  })

  it('reports resolving while the draft date lookup is in flight', () => {
    const result = resolvePreview({
      ...BASE,
      source: 'draft',
      at: '2031-12-15T12:00:00.000Z',
      defaultVariantLoading: true,
    })
    expect(result.resolving).toBe(true)
    expect(result.renderVariantId).toBeNull()
  })

  it('renders the draft root with published symbols for templates in live mode', () => {
    const result = resolvePreview({ ...BASE, source: 'live', template: true })
    expect(result.renderVariantId).toBe('selected')
    expect(result.publishedRoot).toBe(false)
    expect(result.publishedSymbols).toBe(true)
  })

  it('keeps draft symbols for templates in draft mode', () => {
    const result = resolvePreview({ ...BASE, source: 'draft', template: true })
    expect(result.renderVariantId).toBe('selected')
    expect(result.publishedSymbols).toBe(false)
  })

  it('locks live mode to the server-resolved active variant', () => {
    const result = resolvePreview({
      ...BASE,
      source: 'live',
      at: '2031-12-15T12:00:00.000Z',
      defaultVariantLoading: true,
    })
    expect(result.renderVariantId).toBeNull()
    expect(result.publishedRoot).toBe(true)
    expect(result.resolvedVariantId).toBe('active')
    expect(result.resolving).toBe(false)
  })
})
