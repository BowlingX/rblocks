export const SUPPORTED_LOCALES = ['en', 'de'] as const

export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALE: SupportedLocale = 'en'
export const DEFAULT_TIME_ZONE = 'Europe/Berlin'

function isSupportedLocale(value: string): value is SupportedLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

export function resolveLocale(value: string | null | undefined) {
  if (!value) return DEFAULT_LOCALE
  if (isSupportedLocale(value)) return value
  try {
    const language = new Intl.Locale(value).language
    if (language && isSupportedLocale(language)) return language
  } catch {
    return DEFAULT_LOCALE
  }
  return DEFAULT_LOCALE
}

export function isValidTimeZone(timeZone: string) {
  try {
    Intl.DateTimeFormat('en', { timeZone })
    return true
  } catch {
    return false
  }
}
