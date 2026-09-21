'use client'

import { useCallback, useRef } from 'react'

import { useIntl } from 'react-intl'

import type { CustomControlProps } from '#ui/form/json-form'

import { AssetGalleryDialog } from '#cms/assets/gallery'
import { type ImageEditFeatures, ImageEditDialog } from '#cms/assets/image-edit'
import { Button } from '#ui/button'

import type { AssetFieldValue } from '../asset/types.js'
import type { AssetGalleryAppendOptions } from './use-asset-gallery-append.js'

import { AssetChip, PickTileContent } from './asset-picker-shared.js'
import { messages } from './asset-picker.lang.js'
import styles from './asset-picker.module.css'
import { useAssetGalleryAppend } from './use-asset-gallery-append.js'
import { useAssetImageEdit } from './use-asset-image-edit.js'

interface AssetListPickerOptions
  extends
    AssetGalleryAppendOptions,
    ImageEditFeatures,
    Record<string, unknown> {}

const EMPTY_MARKERS: AssetFieldValue[] = []

export function AssetListPickerControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  options,
}: CustomControlProps<AssetFieldValue[], AssetListPickerOptions>) {
  const intl = useIntl()
  const markers = value ?? EMPTY_MARKERS
  const addRef = useRef<HTMLButtonElement>(null)
  const gallery = useAssetGalleryAppend(markers, onChange, options)

  const removeMarker = useCallback(
    (index: number) => {
      onChange(markers.toSpliced(index, 1))
      addRef.current?.focus()
    },
    [markers, onChange],
  )
  const handleEdited = useCallback(
    (index: number, marker: AssetFieldValue) =>
      onChange(markers.with(index, marker)),
    [markers, onChange],
  )
  const edit = useAssetImageEdit(markers, handleEdited, options)

  return (
    <div className={styles['chips']}>
      {markers.map((marker, index) => (
        <AssetChip
          key={marker.id}
          marker={marker}
          index={index}
          onEdit={readOnly ? undefined : edit.open}
          onRemove={readOnly ? undefined : removeMarker}
          disabled={disabled}
        />
      ))}
      <Button
        id={id}
        ref={addRef}
        variant="secondary"
        className={styles['tile']}
        onClick={gallery.open}
        disabled={disabled || readOnly || gallery.atCap}
        focusableWhenDisabled
      >
        <PickTileContent label={intl.formatMessage(messages.addMulti)} />
      </Button>
      <AssetGalleryDialog {...gallery.dialogProps} finalFocus={addRef} />
      <ImageEditDialog {...edit.dialogProps} />
    </div>
  )
}
