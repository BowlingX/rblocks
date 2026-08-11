import { type ComponentProps, type ReactNode, useMemo } from 'react'

import type { RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'

import { Field as BaseField } from '@base-ui/react/field'

import { fieldLabel } from '#ui/form/field-label.js'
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
}

export function stringifyPreview(data: unknown) {
  if (!data || typeof data !== 'object') {
    return ''
  }

  const values = Object.entries(data)
    .filter(([key]) => key !== ITEM_ID_KEY)
    .map(([, value]) => value)
  if (values.length === 0) {
    return ''
  }

  const firstString = values.find(
    (value) => typeof value === 'string' && value !== '',
  )
  if (typeof firstString === 'string') {
    return firstString
  }

  const first = values[0]
  if (first === null || first === undefined || first === '') {
    return ''
  }
  return '{…}'
}

export function ObjectPreview({
  title,
  description,
  formData,
  fieldId,
  children,
  suffix,
  preview: customPreview,
}: ObjectPreviewProps) {
  const preview = useMemo(() => {
    if (typeof customPreview === 'string') {
      return customPreview
    }
    if (typeof customPreview === 'function') {
      return customPreview(formData)
    }
    return stringifyPreview(formData)
  }, [formData, customPreview])

  return (
    <BaseField.Root className={styles['previewRoot']}>
      <BaseField.Label className={fieldLabel()}>
        <span
          className={truncate()}
          title={typeof title === 'string' ? title : undefined}
        >
          {title}
        </span>
        {suffix}
      </BaseField.Label>
      <div className={styles['previewControlWrapper']}>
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
