'use client'

import { type ReactNode, useCallback, useEffect, useState } from 'react'

import type { LocaleModule } from '@rblocks/core/app/intl/locales'
import type { ConvertedSchema } from '@rblocks/core/ui/form/json-form/json-schema'
import type { IChangeEvent } from '@rjsf/core'

import { localeLoaders } from '@rblocks/core/app/intl/locales'
import { JsonForm } from '@rblocks/core/ui/form/json-form'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { Toast, Toaster } from '@rblocks/core/ui/toast'
import { TooltipProvider } from '@rblocks/core/ui/tooltip'
import { IntlProvider } from 'react-intl'

import { useResolvedScheme } from '../use-resolved-scheme'

const formContext = { popoverPosition: 'bottom' } as const

let cachedMessages: LocaleModule['messages'] | undefined
let messagesPromise: Promise<LocaleModule> | undefined

function PreviewIntl({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState(() => cachedMessages)

  useEffect(() => {
    if (cachedMessages) return
    let active = true
    const promise = (messagesPromise ??= localeLoaders.en())
    const load = async () => {
      const localeModule = await promise
      cachedMessages = localeModule.messages
      if (active) setMessages(localeModule.messages)
    }
    void load()
    return () => {
      active = false
    }
  }, [])

  if (!messages) return null

  return (
    <IntlProvider locale="en" defaultLocale="en" messages={messages}>
      {children}
    </IntlProvider>
  )
}

export function PreviewTheme({ children }: { children: ReactNode }) {
  const theme = useResolvedScheme()
  return (
    <ThemeProvider theme={theme} className="blocks-docs-portal not-prose">
      <TooltipProvider>{children}</TooltipProvider>
    </ThemeProvider>
  )
}

export function PreviewFrame({ children }: { children: ReactNode }) {
  return (
    <PreviewIntl>
      <PreviewTheme>
        <Toast.Provider>
          {children}
          <Toaster />
        </Toast.Provider>
      </PreviewTheme>
    </PreviewIntl>
  )
}

export function PreviewForm({
  jsonSchema,
  uiSchema,
  validator,
}: Pick<ConvertedSchema, 'uiSchema' | 'jsonSchema'> &
  Partial<Pick<ConvertedSchema, 'validator'>>) {
  const [formData, setFormData] = useState<Record<string, unknown>>({})

  const handleChange = useCallback(
    (data: IChangeEvent<Record<string, unknown>>) => {
      if (data.formData) setFormData(data.formData)
    },
    [],
  )

  return (
    <JsonForm<Record<string, unknown>>
      formContext={formContext}
      schema={jsonSchema}
      uiSchema={uiSchema}
      validator={validator}
      formData={formData}
      onChange={handleChange}
    />
  )
}

export function PreviewCard(props: Parameters<typeof PreviewForm>[0]) {
  return (
    <PreviewFrame>
      <PreviewForm {...props} />
    </PreviewFrame>
  )
}
