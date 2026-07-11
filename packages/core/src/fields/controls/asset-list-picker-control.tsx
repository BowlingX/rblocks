'use client'

import { useCallback, useMemo, useRef, useState } from 'react'

import { useIntl } from 'react-intl'

import type { AssetKind } from '#cms/assets'
import type { AssetGalleryPickerConfig } from '#cms/assets/gallery'
import type { AssetGalleryItemFragment } from '#gql/graphql.js'
import type { CustomControlProps } from '#ui/form/json-form'

import { AssetGalleryDialog } from '#cms/assets/gallery'
import { Button } from '#ui/button'

import type { AssetFieldValue } from '../asset/types.js'

import {
  AssetChip,
  PickTileContent,
  markerFromGalleryItem,
} from './asset-picker-shared.js'
import { messages } from './asset-picker.lang.js'
import styles from './asset-picker.module.css'

interface AssetListPickerOptions extends Record<string, unknown> {
  accept?: AssetKind[]
  maxItems?: number
}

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
  const [open, setOpen] = useState(false)
  const markers = value ?? EMPTY_MARKERS
  const accept = options?.accept
  const maxItems = options?.maxItems

  const handleConfirm = useCallback(
    (items: AssetGalleryItemFragment[]) => {
      const existing = new Set(markers.map((marker) => marker.id))
      const merged = [...markers]
      for (const item of items) {
        const marker = markerFromGalleryItem(item)
        if (!marker || existing.has(marker.id)) continue
        merged.push(marker)
        existing.add(marker.id)
      }
      onChange(maxItems == null ? merged : merged.slice(0, maxItems))
    },
    [markers, maxItems, onChange],
  )

  const addRef = useRef<HTMLButtonElement>(null)
  const removeMarker = useCallback(
    (assetId: string) => {
      onChange(markers.filter((marker) => marker.id !== assetId))
      addRef.current?.focus()
    },
    [markers, onChange],
  )

  const remaining =
    maxItems == null ? undefined : Math.max(0, maxItems - markers.length)
  const picker = useMemo<AssetGalleryPickerConfig>(
    () => ({
      mode: 'multi',
      accept,
      maxSelectable: remaining,
      disabledAssetIds: markers.map((marker) => marker.id),
      onConfirm: handleConfirm,
    }),
    [accept, remaining, markers, handleConfirm],
  )

  const handleOpen = useCallback(() => setOpen(true), [])
  const atCap = maxItems != null && markers.length >= maxItems
  const removeLabel = intl.formatMessage(messages.removeItem)

  return (
    <div className={styles['chips']}>
      {markers.map((marker) => (
        <AssetChip
          key={marker.id}
          marker={marker}
          removeLabel={removeLabel}
          onRemove={readOnly ? undefined : removeMarker}
          disabled={disabled}
        />
      ))}
      <Button
        id={id}
        ref={addRef}
        variant="secondary"
        className={styles['tile']}
        onClick={handleOpen}
        disabled={disabled || readOnly || atCap}
        focusableWhenDisabled
      >
        <PickTileContent label={intl.formatMessage(messages.addMulti)} />
      </Button>
      <AssetGalleryDialog
        open={open}
        onOpenChange={setOpen}
        picker={picker}
        finalFocus={addRef}
      />
    </div>
  )
}
