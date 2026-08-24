import { describe, expect, it } from 'vitest'

import {
  buildExitPath,
  buildPreviewPath,
  isPreviewPath,
  parseAtParam,
  parseSourceParam,
  parseViewportParam,
} from './preview-path.js'

const BASE = '/documents/9a1f37e2-1111-4a5a-8b8b-000000000001'
const SYMBOL_ID = '9a1f37e2-2222-4a5a-8b8b-000000000002'

describe('isPreviewPath', () => {
  it('matches the preview suffix with and without a symbol stack', () => {
    expect(isPreviewPath(`${BASE}/preview`)).toBe(true)
    expect(isPreviewPath(`${BASE}/${SYMBOL_ID}/preview`)).toBe(true)
    expect(isPreviewPath(`${BASE}/preview/`)).toBe(true)
    expect(isPreviewPath(BASE)).toBe(false)
    expect(isPreviewPath(`${BASE}/${SYMBOL_ID}`)).toBe(false)
  })
})

describe('buildPreviewPath', () => {
  it('appends the preview segment and keeps the variant param', () => {
    expect(buildPreviewPath(BASE, '?v=abc', 'mobile')).toEqual({
      pathname: `${BASE}/preview`,
      search: '?v=abc&viewport=mobile',
    })
  })

  it('keeps the symbol stack and works without a viewport', () => {
    expect(buildPreviewPath(`${BASE}/${SYMBOL_ID}`, '')).toEqual({
      pathname: `${BASE}/${SYMBOL_ID}/preview`,
      search: '',
    })
  })

  it('does not double the segment on a preview path', () => {
    expect(buildPreviewPath(`${BASE}/preview`, '', 'desktop')).toEqual({
      pathname: `${BASE}/preview`,
      search: '?viewport=desktop',
    })
  })
})

describe('buildExitPath', () => {
  it('strips the segment and preview-only params, keeping v', () => {
    expect(
      buildExitPath(
        `${BASE}/preview`,
        '?v=abc&viewport=mobile&at=x&sv=y&source=live',
      ),
    ).toEqual({ pathname: BASE, search: '?v=abc' })
  })

  it('returns to the same nesting depth', () => {
    expect(buildExitPath(`${BASE}/${SYMBOL_ID}/preview`, '')).toEqual({
      pathname: `${BASE}/${SYMBOL_ID}`,
      search: '',
    })
  })

  it('is a no-op outside preview', () => {
    expect(buildExitPath(BASE, '?v=abc')).toEqual({
      pathname: BASE,
      search: '?v=abc',
    })
  })
})

describe('param parsing', () => {
  it('accepts only known viewport preset ids', () => {
    expect(parseViewportParam('mobile')).toBe('mobile')
    expect(parseViewportParam('watch')).toBeNull()
    expect(parseViewportParam('toString')).toBeNull()
    expect(parseViewportParam(null)).toBeNull()
  })

  it('normalizes parseable at values to ISO and rejects the rest', () => {
    expect(parseAtParam('2031-01-15T12:00:00Z')).toBe(
      '2031-01-15T12:00:00.000Z',
    )
    expect(parseAtParam('not-a-date')).toBeNull()
    expect(parseAtParam(null)).toBeNull()
  })

  it('accepts only the live source value', () => {
    expect(parseSourceParam('live')).toBe('live')
    expect(parseSourceParam('draft')).toBeNull()
    expect(parseSourceParam(null)).toBeNull()
  })
})
