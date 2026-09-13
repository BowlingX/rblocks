import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import { Select, type SelectOption } from '#ui/form/select'

import { useLanguage } from './language-provider.js'
import { messages } from './language-switcher.lang.js'
import { type AppLocale, SUPPORTED_LOCALES } from './locales/index.js'

let cachedOptions: SelectOption<AppLocale>[] | undefined

function autonym(locale: AppLocale) {
  return (
    new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale
  )
}

function getLocaleOptions() {
  cachedOptions ??= SUPPORTED_LOCALES.map((value) => ({
    value,
    label: autonym(value),
  }))
  return cachedOptions
}

export function useLocaleOptions() {
  return getLocaleOptions()
}

interface LanguageSwitcherProps {
  /** Invoked after the locale switched (e.g. to persist it to the account). */
  onLocaleChange?: (locale: AppLocale, previous: AppLocale) => void
}

export function LanguageSwitcher({ onLocaleChange }: LanguageSwitcherProps) {
  const intl = useIntl()
  const { locale, setLocale } = useLanguage()
  const options = useLocaleOptions()
  const triggerProps = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.language) }),
    [intl],
  )
  const handleValueChange = useCallback(
    (value: AppLocale | null) => {
      if (!value || value === locale) return
      setLocale(value)
      onLocaleChange?.(value, locale)
    },
    [locale, onLocaleChange, setLocale],
  )

  return (
    <Select
      options={options}
      value={locale}
      onValueChange={handleValueChange}
      triggerProps={triggerProps}
    />
  )
}
