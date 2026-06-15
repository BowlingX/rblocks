'use client'

import { useCallback, useEffect, useState } from 'react'

import type { ConvertedSchema } from '@rblocks/core/schema'
import type { IChangeEvent } from '@rjsf/core'

import { JsonForm } from '@rblocks/core/ui/form/json-form'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { useTheme } from 'next-themes'
import { IntlProvider } from 'react-intl'

type BlocksTheme = 'light' | 'dark' | 'system'

const formContext = { popoverPosition: 'bottom' } as const

export function PreviewCard({
  jsonSchema,
  uiSchema,
  validator,
}: Pick<ConvertedSchema, 'uiSchema' | 'jsonSchema'> &
  Partial<Pick<ConvertedSchema, 'validator'>>) {
  const [formData, setFormData] = useState<Record<string, unknown>>({})
  const { resolvedTheme } = useTheme()
  const [theme, setTheme] = useState<BlocksTheme>('system')

  useEffect(() => {
    setTheme(resolvedTheme === 'dark' ? 'dark' : 'light')
  }, [resolvedTheme])

  const handleChange = useCallback(
    (data: IChangeEvent<Record<string, unknown>>) => {
      if (data.formData) setFormData(data.formData)
    },
    [],
  )

  return (
    <IntlProvider locale="en" defaultLocale="en">
      <ThemeProvider theme={theme}>
        <JsonForm<Record<string, unknown>>
          formContext={formContext}
          schema={jsonSchema}
          uiSchema={uiSchema}
          validator={validator}
          formData={formData}
          onChange={handleChange}
        />
      </ThemeProvider>
    </IntlProvider>
  )
}
