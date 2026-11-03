import { readLocalStorage, writeLocalStorage } from '#utils/local-storage.js'

import {
  type AppLocale,
  appLocaleOf,
  DEFAULT_LOCALE,
  isAppLocale,
} from './locales/index.js'

const STORAGE_KEY = 'rblocks.locale'

export function resolveInitialLocale() {
  const stored = readLocalStorage(STORAGE_KEY)
  if (stored && isAppLocale(stored)) return stored
  for (const candidate of window.navigator.languages) {
    const language = appLocaleOf(candidate)
    if (language) return language
  }
  return DEFAULT_LOCALE
}

export function persistLocale(locale: AppLocale) {
  writeLocalStorage(STORAGE_KEY, locale)
}

/** The first language of an OIDC `ui_locales` query parameter the app has a catalog for. */
export function uiLocaleOf(search: string) {
  const tags = new URLSearchParams(search).get('ui_locales')?.split(' ') ?? []
  return (
    tags.map((tag) => appLocaleOf(tag)).find((locale) => locale !== null) ??
    null
  )
}
