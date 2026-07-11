'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

import { Pencil, X } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { AssetKind } from '#cms/assets'
import type { AssetGalleryPickerConfig } from '#cms/assets/gallery'
import type { AssetGalleryItemFragment } from '#gql/graphql.js'
import type { CustomControlProps } from '#ui/form/json-form'

import { AssetGalleryDialog } from '#cms/assets/gallery'
import { Button } from '#ui/button'
import { IconButton } from '#ui/icon-button'
import { VisuallyHidden } from '#ui/visually-hidden'

import type { AssetFieldValue } from '../asset/types.js'

import {
  AssetThumb,
  PickTileContent,
  markerFromGalleryItem,
} from './asset-picker-shared.js'
import { messages } from './asset-picker.lang.js'
import styles from './asset-picker.module.css'

interface AssetPickerOptions extends Record<string, unknown> {
  accept?: AssetKind[]
}

export function AssetPickerControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  options,
}: CustomControlProps<AssetFieldValue | null, AssetPickerOptions>) {
  const intl = useIntl()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const accept = options?.accept

  const handleConfirm = useCallback(
    (items: AssetGalleryItemFragment[]) => {
      const first = items[0]
      const marker = first ? markerFromGalleryItem(first) : null
      if (marker) onChange(marker)
    },
    [onChange],
  )

  const picker = useMemo<AssetGalleryPickerConfig>(
    () => ({
      mode: 'single',
      accept,
      disabledAssetIds: value ? [value.id] : undefined,
      onConfirm: handleConfirm,
    }),
    [accept, value, handleConfirm],
  )

  const handleOpen = useCallback(() => setOpen(true), [])
  const handleClear = useCallback(() => {
    onChange(null)
    triggerRef.current?.focus()
  }, [onChange])

  return (
    <div className={styles['single']}>
      <div className={styles['chip']}>
        <Button
          id={id}
          ref={triggerRef}
          variant="secondary"
          className={value ? styles['thumbButton'] : styles['tile']}
          onClick={handleOpen}
          disabled={disabled || readOnly}
          focusableWhenDisabled
        >
          {value ? (
            <>
              <AssetThumb marker={value} />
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
        {value && !readOnly ? (
          <IconButton
            className={styles['chipRemove']}
            variant="secondary"
            aria-label={intl.formatMessage(messages.removeItem)}
            onClick={handleClear}
            disabled={disabled}
          >
            <X />
          </IconButton>
        ) : null}
      </div>
      <AssetGalleryDialog
        open={open}
        onOpenChange={setOpen}
        picker={picker}
        finalFocus={triggerRef}
      />
    </div>
  )
}
