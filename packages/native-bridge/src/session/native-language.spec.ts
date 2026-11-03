import { expect, it } from 'vitest'

import { POINTER_CONFIGURATION } from '#__fixtures__/native-peer.js'

import { languageOf } from './native-language.js'

it('knows no language before native answered hello', () => {
  expect(languageOf(null)).toEqual({ locale: null, timeZone: null })
})

it("follows native's locale by language and falls back to English", () => {
  const configured = (locale: string) =>
    languageOf({ ...POINTER_CONFIGURATION, locale, timeZone: 'Asia/Tokyo' })
  expect(configured('de-AT')).toEqual({ locale: 'de', timeZone: 'Asia/Tokyo' })
  expect(configured('fr')).toEqual({ locale: 'en', timeZone: 'Asia/Tokyo' })
})
