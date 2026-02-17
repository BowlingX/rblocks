'use client'

import { Autocomplete } from '@base-ui/react/autocomplete'
import { Variable } from 'lucide-react'
import { type KeyboardEvent, memo, useCallback, useEffect, useRef } from 'react'
import { Tooltip } from '../../tooltip/tooltip'
import styles from './color-picker-preset-list.module.css'
import { ColorSwatch } from './color-swatch'
import type { ColorPreset } from './preset-colors'

interface ColorPickerPresetListProps<
  TPreset extends ColorPreset = ColorPreset,
> {
  presets: readonly TPreset[]
  selectedValue: TPreset['value'] | null
  open: boolean
  onSelect: (value: TPreset['value']) => void
  onEscape: () => void
}

function ColorPickerPresetListFn<TPreset extends ColorPreset = ColorPreset>({
  presets,
  selectedValue,
  open,
  onSelect,
  onEscape,
}: ColorPickerPresetListProps<TPreset>) {
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const frame = requestAnimationFrame(() => {
      const selected = listRef.current?.querySelector('[data-selected]')
      // @ts-expect-error `container` is not typed yet, see https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollIntoView#container
      selected?.scrollIntoView({ block: 'nearest', container: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  const handleItemClick = useCallback(
    (preset: ColorPreset) => {
      onSelect(preset.value as TPreset['value'])
    },
    [onSelect],
  )

  const handleSearchKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Escape') {
        onEscape()
      }
    },
    [onEscape],
  )

  return (
    <Autocomplete.Root
      open
      items={presets as unknown as ColorPreset[]}
      autoHighlight="always"
      keepHighlight
    >
      <Autocomplete.Input
        className={styles.searchInput}
        placeholder="Search colors"
        onKeyDown={handleSearchKeyDown}
      />
      <Autocomplete.Empty className={styles.emptyMessage}>
        No colors found
      </Autocomplete.Empty>
      <Autocomplete.List ref={listRef} className={styles.presetList}>
        {(preset: ColorPreset) => {
          const isVar = preset.value.startsWith('var(')
          const varName = isVar
            ? preset.value.slice(4, preset.value.indexOf(')'))
            : null
          return (
            <Autocomplete.Item
              key={preset.value}
              value={preset}
              className={styles.presetItem}
              onClick={() => handleItemClick(preset)}
              data-selected={
                selectedValue !== null &&
                selectedValue.toLowerCase() === preset.value.toLowerCase()
                  ? ''
                  : undefined
              }
            >
              <ColorSwatch
                color={preset.swatch ?? preset.value}
                className={styles.swatch}
              />
              <span className={styles.presetItemLabel}>{preset.label}</span>
              {isVar ? (
                <Tooltip
                  trigger={<Variable className={styles.presetItemVariable} />}
                >
                  {varName}
                </Tooltip>
              ) : (
                <span className={styles.presetItemValue}>{preset.value}</span>
              )}
            </Autocomplete.Item>
          )
        }}
      </Autocomplete.List>
    </Autocomplete.Root>
  )
}

export const ColorPickerPresetList = memo(
  ColorPickerPresetListFn,
) as typeof ColorPickerPresetListFn
