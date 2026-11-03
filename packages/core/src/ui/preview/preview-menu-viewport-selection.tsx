'use client'

import { useCallback, useMemo } from 'react'

import { cx } from 'cva'
import { ChevronDown, Monitor } from 'lucide-react'
import { useIntl } from 'react-intl'

import type { ViewportPresetId } from '#viewport'

import { NumberField } from '#ui/form/number-field'
import { Menu } from '#ui/menu'
import { shortcuts } from '#ui/shortcuts'
import { VIEWPORT_PRESETS } from '#ui/viewport-presets'

import { CheckableMenuItem } from './preview-checkable-menu-item.js'
import { useFrameGeometry, usePreviewStore } from './preview-context.js'
import { menuTriggerClassName } from './preview-menu-trigger.js'
import {
  MAX_FRAME_WIDTH,
  MIN_FRAME_SIZE,
  presetFits,
  selectActivePreset,
} from './preview-store.js'
import { messages } from './preview.lang.js'
import styles from './styles.module.css'
import { useAnimatedPreviewActions } from './use-animated-preview-actions.js'

const numberFormat: Intl.NumberFormatOptions = { useGrouping: false }

function DeviceMenu({ maxWidth }: { maxWidth: number | null }) {
  const intl = useIntl()
  const { selectDevice, nextDevice, previousDevice } =
    useAnimatedPreviewActions()
  const activePreset = usePreviewStore(selectActivePreset)

  const handleSelect = useCallback(
    (id: string) => {
      selectDevice(id as ViewportPresetId)
    },
    [selectDevice],
  )

  const TriggerIcon = activePreset?.icon ?? Monitor

  return (
    <Menu.Root>
      <Menu.Trigger className={menuTriggerClassName()}>
        <TriggerIcon className={styles['deviceIcon']} />
        {activePreset
          ? intl.formatMessage(activePreset.label)
          : intl.formatMessage(messages.custom)}
        <ChevronDown className={styles['deviceIcon']} />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup>
            {VIEWPORT_PRESETS.map((preset) => {
              const PresetIcon = preset.icon
              return (
                <CheckableMenuItem
                  key={preset.id}
                  value={preset.id}
                  active={preset.id === activePreset?.id}
                  disabled={!presetFits(preset, maxWidth)}
                  onSelect={handleSelect}
                >
                  <PresetIcon className={styles['deviceIcon']} />
                  {intl.formatMessage(preset.label)}
                </CheckableMenuItem>
              )
            })}
            <Menu.Separator />
            <Menu.Item
              onClick={nextDevice}
              shortcut={shortcuts.nextDevice.keys}
            >
              {intl.formatMessage(messages.nextDevice)}
            </Menu.Item>
            <Menu.Item
              onClick={previousDevice}
              shortcut={shortcuts.previousDevice.keys}
            >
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
      <DeviceMenu maxWidth={maxWidth} />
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
