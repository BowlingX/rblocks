'use client'

import { memo, useCallback, useMemo } from 'react'

import {
  Camera,
  Crop,
  Crosshair,
  Grid3x3,
  ImageIcon,
  type LucideIcon,
  Monitor,
  RectangleVertical,
  RotateCcwSquare,
  Smartphone,
  Sparkles,
  Square,
  Tv,
} from 'lucide-react'
import { useIntl } from 'react-intl'

import type { SelectOption } from '#ui/form/select'

import { Select } from '#ui/form/select'
import { Toolbar } from '#ui/toolbar'
import { Tooltip } from '#ui/tooltip'

import type { AspectPresetId } from './aspect-presets.js'
import type { FocalMode } from './image-transform.js'

import { messages } from './image-editor.lang.js'
import { OrientationActions } from './orientation-actions.js'
import styles from './styles.module.css'
import { ToolbarAction, ToolbarToggle } from './toolbar-controls.js'

const PRESET_LABELS = {
  free: 'aspectFree',
  original: 'aspectOriginal',
  '1:1': 'aspectSquare',
  '4:3': 'aspectStandard',
  '3:2': 'aspectClassic',
  '16:9': 'aspectWide',
  '9:16': 'aspectTall',
  '4:5': 'aspectPortrait',
} satisfies Record<AspectPresetId, keyof typeof messages>

const PRESET_ICONS: Record<AspectPresetId, LucideIcon> = {
  free: Crop,
  original: ImageIcon,
  '1:1': Square,
  '4:3': Tv,
  '3:2': Camera,
  '16:9': Monitor,
  '9:16': Smartphone,
  '4:5': RectangleVertical,
}

interface ImageEditorToolbarProps {
  presets: readonly AspectPresetId[]
  preset: AspectPresetId
  onPresetChange: (preset: AspectPresetId) => void
  onRotate: (direction: 1 | -1) => void
  onFlip: (axis: 'x' | 'y') => void
  onReset: () => void
  guides: boolean
  onGuidesChange: (guides: boolean) => void
  focalMode: FocalMode
  onFocalModeChange: (mode: FocalMode) => void
  disabled?: boolean
}

const TOOLTIP_TRIGGER = {
  render: <span className={styles['tooltipWrapper']} />,
}

function AspectPresetSelect({
  presets,
  preset,
  onPresetChange,
  disabled,
}: ImageEditorToolbarProps) {
  const intl = useIntl()

  const options = useMemo<SelectOption<AspectPresetId>[]>(
    () =>
      presets.map((id) => {
        const Icon = PRESET_ICONS[id]
        return {
          value: id,
          label: (
            <>
              <Icon />
              {intl.formatMessage(messages[PRESET_LABELS[id]])}
            </>
          ),
        }
      }),
    [intl, presets],
  )

  // Deliberately not a Toolbar.Button: Select sets its own tabIndex, which
  // wins over the roving one and would leave two stops inside the toolbar.
  const aspectTrigger = useMemo(
    () => ({ 'aria-label': intl.formatMessage(messages.aspectLabel) }),
    [intl],
  )

  const handlePreset = useCallback(
    (next: AspectPresetId | null) => onPresetChange(next ?? 'free'),
    [onPresetChange],
  )

  return (
    <Tooltip
      triggerProps={TOOLTIP_TRIGGER}
      trigger={
        <Select
          options={options}
          value={preset}
          onValueChange={handlePreset}
          disabled={disabled}
          triggerProps={aspectTrigger}
          triggerWrapperClassName={styles['aspectSelect']}
        />
      }
    >
      {intl.formatMessage(messages.aspectLabel)}
      <span className={styles['tooltipHint']}>
        {intl.formatMessage(messages.aspectHint)}
      </span>
    </Tooltip>
  )
}

export const ImageEditorToolbar = memo(function ImageEditorToolbar(
  props: ImageEditorToolbarProps,
) {
  const { focalMode, onFocalModeChange, guides, disabled } = props
  const intl = useIntl()
  const smart = focalMode === 'smart'
  const setSmart = useCallback(
    (next: boolean) => onFocalModeChange(next ? 'smart' : 'manual'),
    [onFocalModeChange],
  )

  return (
    <Toolbar.Root
      variant="flat"
      className={styles['toolbar']}
      aria-label={intl.formatMessage(messages.toolbarLabel)}
    >
      <AspectPresetSelect {...props} />
      <Toolbar.Separator />
      <OrientationActions
        onRotate={props.onRotate}
        onFlip={props.onFlip}
        disabled={disabled}
      />
      <Toolbar.Separator />
      <ToolbarToggle
        label={intl.formatMessage(messages.focalToggle)}
        title={intl.formatMessage(
          smart ? messages.focalSmartTitle : messages.focalManualTitle,
        )}
        hint={intl.formatMessage(
          smart ? messages.focalSmartHint : messages.focalManualHint,
        )}
        icon={<Crosshair />}
        activeIcon={<Sparkles />}
        pressed={smart}
        onPressedChange={setSmart}
        disabled={disabled}
      />
      <ToolbarToggle
        label={intl.formatMessage(messages.toggleGuides)}
        icon={<Grid3x3 />}
        pressed={guides}
        onPressedChange={props.onGuidesChange}
        disabled={disabled}
      />
      <ToolbarAction
        label={intl.formatMessage(messages.reset)}
        icon={<RotateCcwSquare />}
        onClick={props.onReset}
        disabled={disabled}
      />
    </Toolbar.Root>
  )
})
