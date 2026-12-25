import { type ReactNode, useMemo } from 'react'

import { Field as BaseField } from '@base-ui/react/field'
import { useIntl } from 'react-intl'

import { messages } from '#ui/form/json-form/json-form.lang.js'
import { NestedFields } from '#ui/form/json-form/theme/nested-fields'
import { RenderObjectFlatContext } from '#ui/form/json-form/theme/templates/object-field/object-field.jsx'

import styles from './styles.module.css'

interface LazyArrayItemProps {
  fieldId: string
  title?: string
  description?: string
  preview: string
  children: ReactNode
}

export function LazyArrayItem({
  fieldId,
  title,
  description,
  preview,
  children,
}: LazyArrayItemProps) {
  const intl = useIntl()
  const previewProps = useMemo(
    () => ({
      'aria-label': title,
      value: preview,
      className: styles['lazyItemPreview'],
    }),
    [title, preview],
  )
  return (
    <BaseField.Root className={styles['lazyItem']}>
      <NestedFields
        fieldId={fieldId}
        title={title || intl.formatMessage(messages.object)}
        description={description}
        preview={previewProps}
      >
        <RenderObjectFlatContext value={true}>
          {children}
        </RenderObjectFlatContext>
      </NestedFields>
    </BaseField.Root>
  )
}
