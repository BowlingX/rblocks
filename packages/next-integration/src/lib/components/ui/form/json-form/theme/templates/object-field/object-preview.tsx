import { Field as BaseField } from '@base-ui/react/field'
import type { FormContextType, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'
import { type ComponentProps, type ReactNode, useMemo } from 'react'
import { Input } from '@/lib/components/ui/form/input/input'
import type { ObjectFieldTemplate } from '@/lib/components/ui/form/json-form/theme/templates/object-field/object-field'
import { ConditionalFormPopover } from '@/lib/components/ui/popover/conditional-form-popover'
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

/**
 * TODO: Render better previews
 * Stringifies object values for preview display
 */
function stringifyPreview(data: unknown): string {
  if (!data || typeof data !== 'object') {
    return ''
  }

  const entries = Object.entries(data)
  if (entries.length === 0) {
    return ''
  }

  return entries
    .map(([key, value]) => {
      if (value === null || value === undefined || value === '') {
        return null
      }
      if (typeof value === 'object') {
        return `${key}: {...}`
      }
      const strValue = String(value)
      return `${key}: ${strValue.length > 15 ? `${strValue.slice(0, 15)}…` : strValue}`
    })
    .filter(Boolean)
    .join(', ')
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
    <BaseField.Root className={styles.previewRoot}>
      <BaseField.Label className={styles.previewLabel}>
        <span
          className={styles.labelText}
          title={typeof title === 'string' ? title : undefined}
        >
          {title}
        </span>
        {suffix}
      </BaseField.Label>
      <div className={styles.previewControlWrapper}>
        <ConditionalFormPopover
          fieldId={fieldId}
          title={title}
          description={description}
          nativeButton={false}
          renderTrigger={
            <Input
              type="button"
              readOnly
              value={preview || '(empty)'}
              className={styles.previewInput}
            />
          }
        >
          {children}
        </ConditionalFormPopover>
      </div>
    </BaseField.Root>
  )
}
