import type { Locale } from 'date-fns'
import type { ResolvedIntlConfig } from 'react-intl'
import type { z } from 'zod'

export const SUPPORTED_LOCALES = ['en', 'de'] as const

export type AppLocale = (typeof SUPPORTED_LOCALES)[number]

export const DEFAULT_LOCALE: AppLocale = 'en'

export interface LocaleModule {
  locale: AppLocale
  dir: 'ltr' | 'rtl'
  messages: ResolvedIntlConfig['messages']
  dateFnsLocale: Locale
  zodLocale: Parameters<typeof z.config>[0]
}

export function isAppLocale(value: string): value is AppLocale {
  return (SUPPORTED_LOCALES as readonly string[]).includes(value)
}

export const localeLoaders: Record<AppLocale, () => Promise<LocaleModule>> = {
  en: () => import('#app/intl/locales/en.js').then((m) => m.enLocaleModule),
  de: () => import('#app/intl/locales/de.js').then((m) => m.deLocaleModule),
}
