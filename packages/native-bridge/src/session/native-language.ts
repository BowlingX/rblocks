'use client'

import { useMemo } from 'react'

import type { ExternalLanguage } from '@rblocks/core/internal/app/intl/session-language-provider.jsx'

import {
  appLocaleOf,
  DEFAULT_LOCALE,
} from '@rblocks/core/internal/app/intl/locales/index.js'

import type { Configure } from '#protocol'

import { useBridgeConfiguration } from '#bridge'

/** The page's language for native's configuration: its locale, else English, and its time zone; unknown before native answered `hello`. */
export function languageOf(configure: Configure | null): ExternalLanguage {
  if (!configure) return { locale: null, timeZone: null }
  return {
    locale: appLocaleOf(configure.locale) ?? DEFAULT_LOCALE,
    timeZone: configure.timeZone,
  }
}

/** The language native configured, which the page follows over the account's without saving it. */
export function useNativeLanguage() {
  const { locale, timeZone } = languageOf(useBridgeConfiguration())
  return useMemo<ExternalLanguage>(
    () => ({ locale, timeZone }),
    [locale, timeZone],
  )
}
