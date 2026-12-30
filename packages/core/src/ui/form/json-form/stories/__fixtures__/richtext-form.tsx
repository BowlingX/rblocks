'use client'

import { type CSSProperties, useCallback, useMemo, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { RJSFSchema, UiSchema } from '@rjsf/utils'
import type { JSONContent } from '@tiptap/core'

import '#ui/form/json-form/theme/fields/richtext-field/richtext-field.jsx'

import { JsonForm } from '../../json-form.js'

const columnStyle: CSSProperties = { width: 320 }

interface RichTextFormProps {
  content: JSONContent
  /** The field's `ui:options` */
  options: Record<string, unknown>
  readonly?: boolean
}

/** A rich text field above another one, in a form as narrow as the inspector's. */
export function RichTextForm({
  content,
  options,
  readonly = false,
}: RichTextFormProps) {
  const [formData, setFormData] = useState<unknown>(() => ({ content }))
  const keep = useCallback(
    (event: IChangeEvent) => setFormData(event.formData),
    [],
  )
  const [schema] = useState<RJSFSchema>({
    type: 'object',
    properties: {
      content: { type: 'object', additionalProperties: true, title: 'Content' },
      note: { type: 'string', title: 'Note' },
    },
  })
  const uiSchema = useMemo<UiSchema>(
    () => ({
      content: {
        'ui:field': 'RichTextField',
        'ui:options': options,
        'ui:readonly': readonly,
      },
    }),
    [options, readonly],
  )
  return (
    <div style={columnStyle}>
      <JsonForm
        schema={schema}
        uiSchema={uiSchema}
        formData={formData}
        onChange={keep}
      />
    </div>
  )
}
