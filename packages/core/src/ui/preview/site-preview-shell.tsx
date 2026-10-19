'use client'

import { type PropsWithChildren, use } from 'react'

import { IntlProvider } from 'react-intl'

import type { PreviewPreferences } from '#preview'

import { sharedIntlConfig } from '#app/intl/intl-config.js'
import {
  appLocaleOf,
  type AppLocale,
  localeLoaders,
  type Messages,
} from '#app/intl/locales/index.js'
import { ThemeProvider } from '#ui/theme'
import { toAppearance } from '#ui/theme/color-schemes'
import '#ui/theme/color-schemes/all.css'

import styles from './site-preview.module.css'

const catalogs = new Map<AppLocale, Promise<Messages>>()

function catalog(locale: AppLocale) {
  let messages = catalogs.get(locale)
  if (!messages) {
    messages = localeLoaders[locale]().then((module) => module.messages)
    catalogs.set(locale, messages)
  }
  return messages
}

/** Theme, portal root and translations scoped to the controls, following the editor's preferences; leaves the public document's language and theme intact. */
export function SitePreviewShell({
  locale: fallbackLocale = 'en',
  preferences,
  children,
}: PropsWithChildren<{
  locale?: AppLocale
  preferences?: PreviewPreferences
}>) {
  const locale = appLocaleOf(preferences?.locale ?? '') ?? fallbackLocale
  const messages = use(catalog(locale))
  const { theme, colorScheme } = toAppearance(
    preferences?.theme,
    preferences?.colorScheme,
  )
  return (
    <IntlProvider {...sharedIntlConfig} locale={locale} messages={messages}>
      <ThemeProvider
        direction="ltr"
        theme={theme}
        colorScheme={colorScheme}
        className={styles['shell']}
      >
        {children}
      </ThemeProvider>
    </IntlProvider>
  )
}
