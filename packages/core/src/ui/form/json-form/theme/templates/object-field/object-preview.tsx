import { type ComponentProps, type ReactNode, useMemo } from 'react'

import type {
  GenericObjectType,
  RJSFSchema,
  StrictRJSFSchema,
} from '@rjsf/utils'

import { Field as BaseField } from '@base-ui/react/field'

import { fieldLabel } from '#ui/form/field-label.js'
import { fieldControlWrapper, fieldGrid } from '#ui/form/field-layout.js'
import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'
import { ConditionalFormPopover } from '#ui/popover'
import { truncate } from '#ui/shared/truncate.js'

import type { ObjectFieldTemplate } from './object-field.js'

import { PreviewInput } from '../preview-input.js'
import { stringifyPreview } from './stringify-preview.js'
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
  /** Supplies the option labels an enum value previews as */
  uiSchema?: GenericObjectType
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
  uiSchema,
}: ObjectPreviewProps) {
  const preview = useMemo(() => {
    if (typeof customPreview === 'string') {
      return customPreview
    }
    if (typeof customPreview === 'function') {
      return customPreview(formData)
    }
    return stringifyPreview(formData, { schema, uiSchema })
  }, [formData, customPreview, schema, uiSchema])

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
