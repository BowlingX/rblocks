'use client'

import { useCallback, useMemo } from 'react'

import { cx } from 'cva'
import { Check, ChevronDown, Monitor } from 'lucide-react'
import { useIntl } from 'react-intl'

import { fieldSurface, fieldText } from '#ui/form/field-surface.js'
import { NumberField } from '#ui/form/number-field'
import { Menu } from '#ui/menu'
import {
  VIEWPORT_PRESETS,
  type ViewportPreset,
  type ViewportPresetId,
} from '#ui/viewport-presets'

import { useFrameGeometry, usePreviewStore } from './preview-context.jsx'
import {
  MAX_FRAME_WIDTH,
  MIN_FRAME_SIZE,
  selectActivePreset,
} from './preview-store.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'

const numberFormat: Intl.NumberFormatOptions = { useGrouping: false }

interface DevicePresetItemProps {
  preset: ViewportPreset
  active: boolean
  onSelect: (id: ViewportPresetId) => void
}

function DevicePresetItem({ preset, active, onSelect }: DevicePresetItemProps) {
  const intl = useIntl()
  const PresetIcon = preset.icon
  const handleClick = useCallback(() => {
    onSelect(preset.id)
  }, [onSelect, preset.id])

  return (
    <Menu.Item onClick={handleClick}>
      <span className={styles['deviceItem']}>
        <Check
          className={cx(
            styles['deviceIcon'],
            !active && styles['deviceCheckHidden'],
          )}
        />
        <PresetIcon className={styles['deviceIcon']} />
        {intl.formatMessage(preset.label)}
      </span>
    </Menu.Item>
  )
}

function DeviceMenu() {
  const intl = useIntl()
  const selectDevice = usePreviewStore((state) => state.selectDevice)
  const nextDevice = usePreviewStore((state) => state.nextDevice)
  const previousDevice = usePreviewStore((state) => state.previousDevice)
  const activePreset = usePreviewStore(selectActivePreset)

  const TriggerIcon = activePreset?.icon ?? Monitor

  return (
    <Menu.Root>
      <Menu.Trigger
        className={cx(fieldSurface(), fieldText(), styles['deviceTrigger'])}
      >
        <TriggerIcon className={styles['deviceIcon']} />
        {activePreset
          ? intl.formatMessage(activePreset.label)
          : intl.formatMessage(messages.custom)}
        <ChevronDown className={styles['deviceIcon']} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            {VIEWPORT_PRESETS.map((preset) => (
              <DevicePresetItem
                key={preset.id}
                preset={preset}
                active={preset.id === activePreset?.id}
                onSelect={selectDevice}
              />
            ))}
            <Menu.Separator />
            <Menu.Item onClick={nextDevice} shortcut="⌘.">
              {intl.formatMessage(messages.nextDevice)}
            </Menu.Item>
            <Menu.Item onClick={previousDevice} shortcut="⌘,">
              {intl.formatMessage(messages.previousDevice)}
            </Menu.Item>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}

export interface PreviewMenuViewportSelectionProps {
  className?: string
}

/** Device preset menu with viewport width and height fields. */
export function MenuViewportSelection({
  className,
}: PreviewMenuViewportSelectionProps) {
  const intl = useIntl()
  const setWidth = usePreviewStore((state) => state.setWidth)
  const setHeight = usePreviewStore((state) => state.setHeight)
  const { width, height, maxWidth, maxHeight } = useFrameGeometry()

  const handleWidthChange = useCallback(
    (value: number | null) => {
      if (value != null) setWidth(value)
    },
    [setWidth],
  )

  const handleHeightChange = useCallback(
    (value: number | null) => {
      if (value != null) setHeight(value)
    },
    [setHeight],
  )

  const widthInputProps = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.width) }),
    [intl],
  )
  const heightInputProps = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.height) }),
    [intl],
  )

  return (
    <div className={cx(styles['viewportSelection'], className)}>
      <DeviceMenu />
      <NumberField
        className={styles['dimensionField']}
        min={MIN_FRAME_SIZE}
        max={maxWidth ?? MAX_FRAME_WIDTH}
        value={width}
        onValueChange={handleWidthChange}
        format={numberFormat}
        unit={intl.formatMessage(messages.widthUnit)}
        inputProps={widthInputProps}
      />
      <NumberField
        className={styles['dimensionField']}
        min={MIN_FRAME_SIZE}
        max={maxHeight ?? MAX_FRAME_WIDTH}
        value={height}
        onValueChange={handleHeightChange}
        format={numberFormat}
        unit={intl.formatMessage(messages.heightUnit)}
        inputProps={heightInputProps}
      />
    </div>
  )
}
