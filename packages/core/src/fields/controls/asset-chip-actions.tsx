'use client'

import { useCallback } from 'react'

import { Crop, X } from 'lucide-react'
import { useIntl } from 'react-intl'

import { useAssetGone } from '#cms/assets/asset-records-context.js'
import { IconButton } from '#ui/icon-button'

import type { AssetFieldValue } from '../asset/types.js'

import { messages } from './asset-picker.lang.js'
import styles from './asset-picker.module.css'

export interface AssetChipActionsProps {
  marker: AssetFieldValue
  /** Index in the field's value, which is what the edit dialog is keyed by. */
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
  const gone = useAssetGone(marker.id)
  const handleEdit = useCallback(() => onEdit?.(index), [onEdit, index])
  const handleRemove = useCallback(() => onRemove?.(index), [onRemove, index])

  return (
    <>
      {onEdit && marker.kind === 'image' ? (
        <IconButton
          className={styles['chipEdit']}
          variant="secondary"
          aria-label={intl.formatMessage(messages.editImage)}
          onClick={handleEdit}
          disabled={disabled || gone}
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
