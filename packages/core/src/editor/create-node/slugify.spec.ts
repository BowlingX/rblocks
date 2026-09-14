import { describe, expect, it } from 'vitest'

import { SLUG_PATTERN } from '#cms/tree-core'

import { slugify, slugifyOrRandom } from './slugify.js'

describe('slugify', () => {
  it('keeps file extensions', () => {
    expect(slugify('photo.jpg')).toBe('photo.jpg')
    expect(slugify('Annual Report.PDF')).toBe('annual-report.pdf')
  })

  it('lowercases and replaces unsafe characters', () => {
    expect(slugify('My Fancy File (v2).png')).toBe('my-fancy-file-v2-.png')
  })

  it('strips diacritics', () => {
    expect(slugify('Übersicht Straße.svg')).toBe('ubersicht-stra-e.svg')
  })

  it('trims leading and trailing separators', () => {
    expect(slugify('--draft--')).toBe('draft')
  })

  it('returns an empty string for unusable input', () => {
    expect(slugify('')).toBe('')
    expect(slugify(null)).toBe('')
    expect(slugify('***')).toBe('')
  })

  it('falls back to a valid random slug when nothing URL-safe is left', () => {
    expect(slugifyOrRandom('My Folder')).toBe('my-folder')
    for (const name of ['!!!', '日本語', '']) {
      expect(slugifyOrRandom(name)).toMatch(SLUG_PATTERN)
    }
  })
})
