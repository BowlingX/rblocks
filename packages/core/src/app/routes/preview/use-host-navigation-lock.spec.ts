import { describe, expect, it } from 'vitest'

import { isOwnNavigation } from './use-host-navigation-lock.js'

const url = (href: string) => new URL(href, 'http://localhost/')

describe('isOwnNavigation', () => {
  describe('hash routing', () => {
    const exit = url('/editor#/documents/1?v=2')
    const own = (href: string) => isOwnNavigation(url(href), exit, true)

    it('allows preview routes and the exit route', () => {
      expect(own('/editor#/documents/1/preview?viewport=mobile')).toBe(true)
      expect(own('/editor#/documents/1?v=2')).toBe(true)
    })

    it('blocks anchors, other routes and path changes', () => {
      expect(own('/editor#section')).toBe(false)
      expect(own('/editor#/documents/9')).toBe(false)
      expect(own('/somewhere')).toBe(false)
    })
  })

  describe('path routing', () => {
    const exit = url('/documents/1?v=2')
    const own = (href: string) => isOwnNavigation(url(href), exit, false)

    it('allows preview routes and the exit route', () => {
      expect(own('/documents/1/preview?viewport=mobile')).toBe(true)
      expect(own('/documents/1?v=2')).toBe(true)
    })

    it('blocks anchors and other routes', () => {
      expect(own('/documents/1/preview#section')).toBe(false)
      expect(own('/documents/9')).toBe(false)
    })
  })
})
