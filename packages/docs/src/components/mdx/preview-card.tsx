'use client'

import type { ConvertedSchema } from '@rblocks/core/schema'
import { JsonForm } from '@rblocks/core/ui/form/json-form'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'

type BlocksTheme = 'light' | 'dark' | 'system'

const formContext = { popoverPosition: 'bottom' } as const

export function PreviewCard({
  jsonSchema,
  uiSchema,
  validate,
}: Pick<ConvertedSchema, 'uiSchema' | 'jsonSchema'> &
  Partial<Pick<ConvertedSchema, 'validate'>>) {
  const [formData, setFormData] = useState<Record<string, unknown>>({})
  const { resolvedTheme } = useTheme()
  const [theme, setTheme] = useState<BlocksTheme>('system')

  useEffect(() => {
    setTheme(resolvedTheme === 'dark' ? 'dark' : 'light')
  }, [resolvedTheme])

  return (
    <ThemeProvider theme={theme}>
      <JsonForm
        formContext={formContext}
        schema={jsonSchema}
        uiSchema={uiSchema}
        customValidate={validate}
        formData={formData}
        onChange={(data) =>
          setFormData(data.formData as Record<string, unknown>)
        }
      />
    </ThemeProvider>
  )
}
