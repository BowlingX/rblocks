'use client'

import { type ChangeEvent, useCallback } from 'react'

import { cx } from 'cva'
import { useIntl } from 'react-intl'

import { Field } from '#ui/form/field'
import { Input } from '#ui/form/input'
import { Switch } from '#ui/form/switch'
import { insetDivider } from '#ui/shared/inset-divider.js'
import { Text } from '#ui/text'

import { messages } from './image-edit-dialog.lang.js'
import styles from './styles.module.css'

export interface ImageEditDetailsProps {
  alt: string
  onAltChange: (alt: string) => void
  priority: boolean
  onPriorityChange: (priority: boolean) => void
  readOnly?: boolean
}

/** The two per-placement scalars that sit beside the geometry. */
export function ImageEditDetails({
  alt,
  onAltChange,
  priority,
  onPriorityChange,
  readOnly,
}: ImageEditDetailsProps) {
  const intl = useIntl()
  const handleAlt = useCallback(
    (event: ChangeEvent<HTMLInputElement>) => onAltChange(event.target.value),
    [onAltChange],
  )
  const handleClearAlt = useCallback(() => onAltChange(''), [onAltChange])

  return (
    <div className={cx(styles['details'], insetDivider({ side: 'start' }))}>
      <Text variant="heading3">
        {intl.formatMessage(messages.detailsLabel)}
      </Text>
      <Field
        label={intl.formatMessage(messages.altLabel)}
        helperText={intl.formatMessage(messages.altHelp)}
        render={
          <Input
            value={alt}
            placeholder={intl.formatMessage(messages.altPlaceholder)}
            onChange={handleAlt}
            clearable
            onClear={handleClearAlt}
            disabled={readOnly}
          />
        }
      />
      <Field
        label={intl.formatMessage(messages.priorityLabel)}
        helperText={intl.formatMessage(messages.priorityHelp)}
        render={
          <Switch
            checked={priority}
            onCheckedChange={onPriorityChange}
            disabled={readOnly}
          />
        }
      />
    </div>
  )
}
