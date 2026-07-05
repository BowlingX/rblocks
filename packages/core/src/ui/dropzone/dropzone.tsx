'use client'

import type { ComponentProps, ReactNode } from 'react'

import { cva } from 'cva'
import { UploadCloud } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Text } from '#ui/text'

import { messages } from './dropzone.lang.js'
import styles from './styles.module.css'

const dropzone = cva({
  base: styles['root'],
})

export interface DropzoneProps extends ComponentProps<'div'> {
  /** Highlights the surface while a drag hovers over it. */
  dragging?: boolean
  /** Disables interaction and dims the surface. */
  disabled?: boolean
  /** Action slot rendered under the prompt, typically a browse-files button. */
  action?: ReactNode
}

/**
 * Presentational drop surface for file uploads. It renders the drop affordance
 * only — wire the drag/drop and file-picking behavior (e.g. Uppy's
 * `useDropzone`) around it and mirror the drag state via `dragging`. Children
 * replace the default icon + prompt content.
 */
export function Dropzone({
  dragging = false,
  disabled = false,
  action,
  className,
  children,
  ...rest
}: DropzoneProps) {
  const intl = useIntl()
  return (
    <div
      className={dropzone({ class: className })}
      data-dragging={dragging || undefined}
      data-disabled={disabled || undefined}
      {...rest}
    >
      {children ?? (
        <>
          <UploadCloud aria-hidden="true" className={styles['icon']} />
          <Text variant="secondary">{intl.formatMessage(messages.prompt)}</Text>
          {action}
        </>
      )}
    </div>
  )
}
