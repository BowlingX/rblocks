'use client'

import { type PropsWithChildren, use } from 'react'

import { IntlProvider } from 'react-intl'

import { sharedIntlConfig } from '#app/intl/intl-config.js'
import {
  type AppLocale,
  localeLoaders,
  type Messages,
} from '#app/intl/locales/index.js'
import { ThemeProvider } from '#ui/theme'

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

/** Theme, portal root and translations scoped to the controls; leaves the public document's language and theme intact. */
export function SitePreviewShell({
  locale = 'en',
  children,
}: PropsWithChildren<{ locale?: AppLocale }>) {
  const messages = use(catalog(locale))
  return (
    <IntlProvider {...sharedIntlConfig} locale={locale} messages={messages}>
      <ThemeProvider direction="ltr" className={styles['shell']}>
        {children}
      </ThemeProvider>
    </IntlProvider>
  )
}
