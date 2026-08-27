import {
  type AppLocale,
  appLocaleOf,
  DEFAULT_LOCALE,
  isAppLocale,
} from './locales/index.js'

const STORAGE_KEY = 'rblocks.locale'

function readStoredLocale() {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function resolveInitialLocale() {
  if (typeof window === 'undefined') return DEFAULT_LOCALE
  const stored = readStoredLocale()
  if (stored && isAppLocale(stored)) return stored
  for (const candidate of window.navigator.languages) {
    const language = appLocaleOf(candidate)
    if (language) return language
  }
  return DEFAULT_LOCALE
}

export function persistLocale(locale: AppLocale) {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale)
    return true
  } catch {
    return false
  }
}
