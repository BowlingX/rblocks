import { afterEach, expect, it } from 'vitest'

import { openRightToLeftSite } from '../__fixtures__/right-to-left-site.js'
import { setAppLanguage, siteDirection } from '../site-direction.js'

const root = document.documentElement
let close: (() => void) | undefined

afterEach(() => {
  close?.()
  close = undefined
})

it('is undefined for a site from left to right', () => {
  expect(siteDirection()).toBeUndefined()
})

it("keeps the site's direction under the app's language, and gives the document back", () => {
  close = openRightToLeftSite()
  root.lang = 'ar'
  const takeBack = setAppLanguage({ lang: 'de', dir: 'ltr' })
  expect([root.lang, root.dir, siteDirection()]).toEqual(['de', 'ltr', 'rtl'])
  takeBack()
  expect([root.lang, root.dir, siteDirection()]).toEqual(['ar', 'rtl', 'rtl'])
  root.lang = ''
})

it("keeps the site's direction when the app changes its language", () => {
  close = openRightToLeftSite()
  setAppLanguage({ lang: 'de', dir: 'ltr' })()
  const takeBack = setAppLanguage({ lang: 'en', dir: 'ltr' })
  expect(siteDirection()).toBe('rtl')
  takeBack()
})
