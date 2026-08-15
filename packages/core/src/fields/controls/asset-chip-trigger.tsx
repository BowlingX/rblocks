'use client'

import type { Ref } from 'react'

import { Pencil } from 'lucide-react'
import { useIntl } from 'react-intl'

import { Button } from '#ui/button'
import { VisuallyHidden } from '#ui/visually-hidden'

import type { AssetFieldValue } from '../asset/types.js'

import { AssetThumb, PickTileContent } from './asset-picker-shared.js'
import { messages } from './asset-picker.lang.js'
import styles from './asset-picker.module.css'

export interface AssetChipTriggerProps {
  marker: AssetFieldValue | null | undefined
  id?: string
  ref?: Ref<HTMLButtonElement>
  onClick: () => void
  disabled?: boolean
}

/** The pick tile, or the thumbnail that reopens the gallery to swap the asset. */
export function AssetChipTrigger({
  marker,
  id,
  ref,
  onClick,
  disabled,
}: AssetChipTriggerProps) {
  const intl = useIntl()

  return (
    <Button
      id={id}
      ref={ref}
      variant="secondary"
      className={marker ? styles['thumbButton'] : styles['tile']}
      onClick={onClick}
      disabled={disabled}
      focusableWhenDisabled
    >
      {marker ? (
        <>
          <AssetThumb marker={marker} />
          <VisuallyHidden>
            {intl.formatMessage(messages.changeAsset)}
          </VisuallyHidden>
          <span className={styles['thumbAction']} aria-hidden>
            <Pencil />
          </span>
        </>
      ) : (
        <PickTileContent label={intl.formatMessage(messages.pickSingle)} />
      )}
    </Button>
  )
}
