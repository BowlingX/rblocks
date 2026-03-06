'use client'

import type { ConvertedSchema } from '@rblocks/core/schema'
import { JsonForm } from '@rblocks/core/ui/form/json-form'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { useTheme } from 'next-themes'
import { useEffect, useState } from 'react'

type BlocksTheme = 'light' | 'dark' | 'system'

export function PreviewCard({ jsonSchema, uiSchema }: ConvertedSchema) {
  const [formData, setFormData] = useState<Record<string, unknown>>({})
  const { resolvedTheme } = useTheme()
  const [theme, setTheme] = useState<BlocksTheme>('system')

  useEffect(() => {
    setTheme(resolvedTheme === 'dark' ? 'dark' : 'light')
  }, [resolvedTheme])

  return (
    <div className="not-prose rounded-xl border bg-fd-card p-4 mt-4 mb-6">
      <p className="mb-3 text-sm font-medium text-fd-muted-foreground">
        Preview
      </p>
      <ThemeProvider theme={theme}>
        <JsonForm
          schema={jsonSchema}
          uiSchema={uiSchema}
          formData={formData}
          onChange={(data) =>
            setFormData(data.formData as Record<string, unknown>)
          }
        />
      </ThemeProvider>
    </div>
  )
}
