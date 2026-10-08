import type { Locale } from 'date-fns'
import type { ResolvedIntlConfig } from 'react-intl'
import type * as z from 'zod'

export const SUPPORTED_LOCALES = ['en', 'de'] as const

export type AppLocale = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALE: AppLocale = 'en'

export type Messages = ResolvedIntlConfig['messages']

export interface LocaleModule {
  locale: AppLocale
  dir: 'ltr' | 'rtl'
  messages: Messages
  dateFnsLocale: Locale
  zodLocale: Parameters<typeof z.config>[0]
}

export function isAppLocale(value: string): value is AppLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

/** `de-AT` becomes `de`; a language without a catalog yields null. */
export function appLocaleOf(tag: string): AppLocale | null {
  const language = tag.split('-')[0]
  return language && isAppLocale(language) ? language : null
}

export const localeLoaders: Record<AppLocale, () => Promise<LocaleModule>> = {
  en: () => import('#app/intl/locales/en.js').then((m) => m.enLocaleModule),
  de: () => import('#app/intl/locales/de.js').then((m) => m.deLocaleModule),
}
