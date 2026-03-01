'use client'

import { componentSchemaToJsonSchema } from '@rblocks/core/schema'
import type { ConvertedSchema } from '@rblocks/core/schema'
import { defineComponent, field } from '@rblocks/core/schema/cms'
import { JsonForm } from '@rblocks/core/ui/form/json-form'
import { ThemeProvider } from '@rblocks/core/ui/theme'
import { useTheme } from 'next-themes'
import { useEffect, useMemo, useState } from 'react'

type BlocksTheme = 'light' | 'dark' | 'system'

function PreviewCard({ jsonSchema, uiSchema }: ConvertedSchema) {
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

export function SchemaPreview(props: ConvertedSchema) {
  return <PreviewCard {...props} />
}

type FieldType = keyof typeof fieldBuilders

const fieldBuilders = {
  string: (meta: Parameters<typeof field.string>[0]) =>
    field.object({ value: field.string(meta) }),
  number: (meta: Parameters<typeof field.number>[0]) =>
    field.object({ value: field.number(meta) }),
  boolean: (meta: Parameters<typeof field.boolean>[0]) =>
    field.object({ value: field.boolean(meta) }),
  enum: (meta: Parameters<typeof field.enum>[0]) =>
    field.object({ value: field.enum(meta) }),
  color: (meta: Parameters<typeof field.color>[0]) =>
    field.object({ value: field.color(meta) }),
  richtext: (meta: Parameters<typeof field.richtext>[0]) =>
    field.object({ value: field.richtext(meta) }),
} as const

interface FieldPreviewProps {
  type: FieldType
  options?: Record<string, unknown>
}

export function FieldPreview({ type, options }: FieldPreviewProps) {
  const converted = useMemo(() => {
    const builder = fieldBuilders[type]
    const schema = defineComponent({
      type: 'preview',
      props: builder(options as never),
    })
    return componentSchemaToJsonSchema(schema)
  }, [type, options])

  return <PreviewCard {...converted} />
}
