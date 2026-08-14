'use client'

import { useCallback } from 'react'

import { Crop, X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { IconButton } from '#ui/icon-button'

import type { AssetFieldValue } from '../asset/types.js'

import { intrinsicSizeOf } from './asset-edit-value.js'
import { messages } from './asset-picker.lang.js'
import styles from './asset-picker.module.css'

export interface AssetChipActionsProps {
  marker: AssetFieldValue
  /** Index in the field's value, so a duplicated id still addresses one entry. */
  index: number
  onEdit?: (index: number) => void
  onRemove?: (index: number) => void
  disabled?: boolean
}

/** The overlay buttons on a picked asset; cropping is offered for images only. */
export function AssetChipActions({
  marker,
  index,
  onEdit,
  onRemove,
  disabled,
}: AssetChipActionsProps) {
  const intl = useIntl()
  const handleEdit = useCallback(() => onEdit?.(index), [onEdit, index])
  const handleRemove = useCallback(() => onRemove?.(index), [onRemove, index])

  return (
    <>
      {onEdit && marker.kind === 'image' && intrinsicSizeOf(marker) ? (
        <IconButton
          className={styles['chipEdit']}
          variant="secondary"
          aria-label={intl.formatMessage(messages.editImage)}
          onClick={handleEdit}
          disabled={disabled}
        >
          <Crop />
        </IconButton>
      ) : null}
      {onRemove ? (
        <IconButton
          className={styles['chipRemove']}
          variant="secondary"
          aria-label={intl.formatMessage(messages.removeItem)}
          onClick={handleRemove}
          disabled={disabled}
        >
          <X />
        </IconButton>
      ) : null}
    </>
  )
}
