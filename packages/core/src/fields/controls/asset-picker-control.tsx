'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

import type { AssetKind } from '#cms/assets'
import type { AssetGalleryPickerConfig } from '#cms/assets/gallery'
import type { AssetGalleryItemFragment } from '#gql/graphql.js'
import type { CustomControlProps } from '#ui/form/json-form'

import { AssetGalleryDialog } from '#cms/assets/gallery'
import { ImageEditDialog } from '#cms/assets/image-edit'

import type { AssetFieldValue } from '../asset/types.js'

import { carryAssetEdits } from '../asset/helpers.js'
import { AssetChipActions } from './asset-chip-actions.js'
import { AssetChipTrigger } from './asset-chip-trigger.js'
import { markerFromGalleryItem } from './asset-picker-shared.js'
import styles from './asset-picker.module.css'
import { useAssetImageEdit } from './use-asset-image-edit.js'

interface AssetPickerOptions extends Record<string, unknown> {
  accept?: AssetKind[]
  imageEdit?: boolean
}

export function AssetPickerControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  options,
}: CustomControlProps<AssetFieldValue | null, AssetPickerOptions>) {
  const [open, setOpen] = useState(false)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const accept = options?.accept

  const handleConfirm = useCallback(
    (items: AssetGalleryItemFragment[]) => {
      const first = items[0]
      const marker = first ? markerFromGalleryItem(first) : null
      // Rebuilt from the library row, so authored keys need carrying across.
      if (marker) onChange(carryAssetEdits(marker, value))
    },
    [onChange, value],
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

  const markers = useMemo(() => (value ? [value] : []), [value])
  const handleEdited = useCallback(
    (_index: number, marker: AssetFieldValue) => onChange(marker),
    [onChange],
  )
  const edit = useAssetImageEdit(markers, handleEdited, options?.imageEdit)

  const handleOpen = useCallback(() => setOpen(true), [])
  const handleClear = useCallback(() => {
    onChange(null)
    triggerRef.current?.focus()
  }, [onChange])

  return (
    <div className={styles['single']}>
      <div className={styles['chip']}>
        <AssetChipTrigger
          marker={value}
          id={id}
          ref={triggerRef}
          onClick={handleOpen}
          disabled={disabled || readOnly}
        />
        {value && !readOnly ? (
          <AssetChipActions
            marker={value}
            index={0}
            onEdit={edit.open}
            onRemove={handleClear}
            disabled={disabled}
          />
        ) : null}
      </div>
      <AssetGalleryDialog
        open={open}
        onOpenChange={setOpen}
        picker={picker}
        finalFocus={triggerRef}
      />
      <ImageEditDialog {...edit.dialogProps} />
    </div>
  )
}
