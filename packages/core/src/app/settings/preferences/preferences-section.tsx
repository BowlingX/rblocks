'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import { useAuthClient } from '#app/auth/client.jsx'
import { type AppLocale, LanguageSwitcher, useLanguage } from '#app/intl'
import { Combobox, type ComboboxOption } from '#ui/form/combobox'
import { Field } from '#ui/form/field'
import { Text } from '#ui/text'
import { useToast } from '#ui/toast'

import { SettingsGroup } from '../settings-group.js'
import layout from '../settings-layout.module.css'
import { FrameList } from './frame-list.js'
import { messages } from './preferences-section.lang.js'

let cachedTimeZoneOptions: ComboboxOption<string>[] | undefined

function getTimeZoneOptions() {
  cachedTimeZoneOptions ??= Intl.supportedValuesOf('timeZone').map((value) => ({
    value,
    label: value,
  }))
  return cachedTimeZoneOptions
}

export function PreferencesSection() {
  const intl = useIntl()
  const authClient = useAuthClient()
  const toast = useToast()
  const { timeZone, setLocale } = useLanguage()
  const timeZoneOptions = useMemo(() => getTimeZoneOptions(), [])

  const showError = useCallback(() => {
    toast.add({
      title: intl.formatMessage(messages.updateFailed),
      type: 'error',
    })
  }, [intl, toast])

  const handleLocaleChange = useCallback(
    async (next: AppLocale, previous: AppLocale) => {
      const { error } = await authClient.updateUser({ locale: next })
      if (error) {
        setLocale(previous)
        showError()
        return
      }
      toast.add({ title: intl.formatMessage(messages.languageUpdated) })
    },
    [authClient, intl, setLocale, showError, toast],
  )

  const handleTimeZoneChange = useCallback(
    async (next: string) => {
      if (!next || next === timeZone) return
      const { error } = await authClient.updateUser({ timezone: next })
      if (error) {
        showError()
        return
      }
      toast.add({ title: intl.formatMessage(messages.timezoneUpdated) })
    },
    [authClient, intl, showError, timeZone, toast],
  )

  return (
    <div className={layout['sections']}>
      <SettingsGroup title={intl.formatMessage(messages.title)}>
        <Field
          label={intl.formatMessage(messages.language)}
          labelPosition="top"
        >
          <LanguageSwitcher onLocaleChange={handleLocaleChange} />
        </Field>
        <Field
          label={intl.formatMessage(messages.timezone)}
          labelPosition="top"
        >
          <Combobox
            options={timeZoneOptions}
            value={timeZone}
            onValueChange={handleTimeZoneChange}
            placeholder={intl.formatMessage(messages.timezonePlaceholder)}
          />
        </Field>
      </SettingsGroup>
      <SettingsGroup title={intl.formatMessage(messages.canvas)}>
        <Text variant="secondary">
          {intl.formatMessage(messages.canvasNote)}
        </Text>
        <FrameList />
      </SettingsGroup>
    </div>
  )
}
