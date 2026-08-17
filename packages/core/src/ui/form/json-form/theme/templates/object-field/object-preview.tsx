import { type ComponentProps, type ReactNode, useMemo } from 'react'

import { Field as BaseField } from '@base-ui/react/field'
import {
  type RJSFSchema,
  type StrictRJSFSchema,
  orderProperties,
} from '@rjsf/utils'

import { fieldLabel } from '#ui/form/field-label.js'
import { fieldControlWrapper, fieldGrid } from '#ui/form/field-layout.js'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { ConditionalFormPopover } from '#ui/popover'
import { truncate } from '#ui/shared/truncate.js'
import { ITEM_ID_KEY } from '#yjs'

import type { ObjectFieldTemplate } from './object-field.js'

import { PreviewInput } from '../preview-input.js'
import styles from './styles.module.css'

type ObjectPreviewProps<
  T = unknown,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
> = Pick<
  ComponentProps<typeof ObjectFieldTemplate<T, S, F>>,
  'formData' | 'description' | 'required'
> & {
  /** The field ID for this popover's contents */
  fieldId: string
  children: ReactNode
  title?: ReactNode
  suffix?: ReactNode
  /** Custom preview string or function to generate preview from formData */
  preview?: string | ((data: unknown) => string)
  schema?: S
}

interface PreviewOptions {
  schema?: StrictRJSFSchema
  previewField?: unknown
}

function previewCandidateKeys(
  data: Record<string, unknown>,
  { schema, previewField }: PreviewOptions = {},
) {
  const keys = Object.keys(data).filter((key) => key !== ITEM_ID_KEY)
  const order = [previewField, ...Object.keys(schema?.properties ?? {})].filter(
    (key): key is string => typeof key === 'string' && key !== '*',
  )
  return orderProperties(keys, [...new Set(order), '*'])
}

export function stringifyPreview(data: unknown, options?: PreviewOptions) {
  if (!data || typeof data !== 'object') {
    return ''
  }

  const record = data as Record<string, unknown>
  const values = previewCandidateKeys(record, options).map((key) => record[key])

  const label = values.find(
    (value) => typeof value === 'string' && value !== '',
  )
  if (typeof label === 'string') {
    return label
  }

  const hasValue = values.some(
    (value) => value !== null && value !== undefined && value !== '',
  )
  return hasValue ? '{…}' : ''
}

export function ObjectPreview({
  title,
  description,
  formData,
  fieldId,
  children,
  suffix,
  preview: customPreview,
  schema,
}: ObjectPreviewProps) {
  const preview = useMemo(() => {
    if (typeof customPreview === 'string') {
      return customPreview
    }
    if (typeof customPreview === 'function') {
      return customPreview(formData)
    }
    return stringifyPreview(formData, { schema })
  }, [formData, customPreview, schema])

  return (
    <BaseField.Root className={fieldGrid()}>
      <BaseField.Label className={fieldLabel()}>
        <span
          className={truncate()}
          title={typeof title === 'string' ? title : undefined}
        >
          {title}
        </span>
        {suffix}
      </BaseField.Label>
      <div
        className={fieldControlWrapper({
          class: styles['previewControlWrapper'],
        })}
      >
        <ConditionalFormPopover
          fieldId={fieldId}
          title={title}
          description={description}
          nativeButton={false}
          renderTrigger={
            <PreviewInput value={preview} className={styles['previewInput']} />
          }
        >
          {children}
        </ConditionalFormPopover>
      </div>
    </BaseField.Root>
  )
}
