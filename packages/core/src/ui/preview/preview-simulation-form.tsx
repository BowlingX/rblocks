'use client'

import { useCallback, useMemo, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { useIntl } from 'react-intl'

import { field } from '#schema'
import { JsonForm } from '#ui/form/json-form'

import type { PreviewMenuSimulationProps } from './preview-menu-simulation.js'
import type { PreviewSource } from './preview-simulation-shared.js'

import {
  type PreviewSelection,
  previewSelectionField,
  PREVIEW_FORM_CONTEXT,
  previewFormSchemaProps,
} from './preview-selection-schema.js'
import { variantOption } from './preview-variant-option.js'
import { messages } from './preview.lang.js'
import { messages as selectionMessages } from './site-preview-controls.lang.js'
import styles from './styles.module.css'

export interface PreviewSimulationSettings {
  source: PreviewSource
  at: string | null
  variantId: string | null
}

type FormData = { source: PreviewSource; selection: PreviewSelection }

function initialData(props: PreviewMenuSimulationProps): FormData {
  const selection: PreviewSelection = props.date
    ? { mode: 'date', at: props.date }
    : props.source === 'live'
      ? { mode: 'automatic' }
      : { mode: 'variant', variant: props.variantId ?? undefined }
  return { source: props.source, selection }
}

function selectionForSource(
  source: PreviewSource,
  selection: PreviewSelection,
  variantId: string | null,
): PreviewSelection {
  if (source === 'live' && selection.mode === 'variant')
    return { mode: 'automatic' }
  if (source === 'draft' && selection.mode === 'automatic')
    return { mode: 'variant', variant: variantId ?? undefined }
  return selection
}

function selectionSettings(
  source: PreviewSource,
  selection: PreviewSelection,
  variantId: string | null,
): PreviewSimulationSettings {
  return {
    source,
    at: selection.mode === 'date' ? (selection.at ?? null) : null,
    variantId:
      selection.mode === 'variant'
        ? (selection.variant ?? variantId)
        : variantId,
  }
}

/** Source changes and selection changes share one update, avoiding competing router navigations. */
export function PreviewSimulationForm(props: PreviewMenuSimulationProps) {
  const intl = useIntl()
  const [formData, setFormData] = useState(() => initialData(props))
  const { onChange, variantId, items } = props
  const form = useMemo(
    () =>
      previewFormSchemaProps({
        source: field.enum({
          label: intl.formatMessage(messages.source),
          widget: 'radio',
          options: [
            {
              value: 'draft',
              label: intl.formatMessage(messages.sourceDraft),
            },
            {
              value: 'live',
              label: intl.formatMessage(messages.sourceLive),
            },
          ],
        }),
        selection: previewSelectionField({
          label: (key) => intl.formatMessage(selectionMessages[key]),
          options:
            formData.source === 'draft'
              ? items.map((item) => variantOption(intl, item))
              : [],
          variantId: variantId ?? undefined,
          automatic: formData.source === 'live',
        }),
      }),
    [intl, formData.source, items, variantId],
  )
  const change = useCallback(
    (event: IChangeEvent<FormData>) => {
      if (!event.formData) return
      const { source } = event.formData
      const selection = selectionForSource(
        source,
        event.formData.selection,
        variantId,
      )
      setFormData({ source, selection })
      onChange(selectionSettings(source, selection, variantId))
    },
    [onChange, variantId],
  )
  return (
    <JsonForm
      className={styles['simulationForm']}
      schema={form.jsonSchema}
      uiSchema={form.uiSchema}
      validator={form.validator}
      formContext={PREVIEW_FORM_CONTEXT}
      formData={formData}
      onChange={change}
      plain
      tagName="div"
    >
      <span />
    </JsonForm>
  )
}
