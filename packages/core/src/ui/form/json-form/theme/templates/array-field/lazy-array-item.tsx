import type { ReactNode } from 'react'

import { RenderObjectFlatContext } from '#ui/form/json-form/theme/templates/object-field/object-field.jsx'
import { ConditionalFormPopover } from '#ui/popover'

import { stringifyPreview } from '../object-field/object-preview.js'
import { PreviewInput } from '../preview-input.js'
import styles from './styles.module.css'

interface LazyArrayItemProps {
  fieldId: string
  title?: string
  description?: string
  formData: unknown
  children: ReactNode
}

export function LazyArrayItem({
  fieldId,
  title,
  description,
  formData,
  children,
}: LazyArrayItemProps) {
  return (
    <ConditionalFormPopover
      fieldId={fieldId}
      title={title}
      description={description}
      nativeButton={false}
      renderTrigger={
        <PreviewInput
          aria-label={title}
          value={stringifyPreview(formData)}
          className={styles['lazyItemPreview']}
        />
      }
    >
      <RenderObjectFlatContext value={true}>{children}</RenderObjectFlatContext>
    </ConditionalFormPopover>
  )
}
