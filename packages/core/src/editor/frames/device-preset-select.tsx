'use client'

import { type RefObject, useCallback, useMemo } from 'react'

import { Select as BaseSelect } from '@base-ui/react/select'
import { ChevronDown } from 'lucide-react'
import { type IntlShape, useIntl } from 'react-intl'

import { fieldIcon } from '#ui/form/field-trigger.js'
import { SelectPopup } from '#ui/form/select'
import { nameForWidth, VIEWPORT_PRESET_BY_ID } from '#ui/viewport-presets'
import {
  DEVICE_PRESETS,
  type DevicePreset,
  type DevicePresetGroup,
} from '#viewport'

import { messages } from './frames.lang.js'
import styles from './frames.module.css'

const orientationMessages = {
  portrait: messages.portrait,
  landscape: messages.landscape,
}

function groupLabel(
  intl: IntlShape,
  { viewport, orientation }: DevicePresetGroup,
) {
  const name = intl.formatMessage(VIEWPORT_PRESET_BY_ID[viewport].label)
  return orientation
    ? intl.formatMessage(orientationMessages[orientation], { name })
    : name
}

function deviceOption(intl: IntlShape, { width }: DevicePreset) {
  return {
    value: width,
    label: (
      <span className={styles['device']}>
        {nameForWidth(intl, width)}{' '}
        <span className={styles['deviceWidth']}>{width}</span>
      </span>
    ),
  }
}

interface DevicePresetSelectProps {
  width: number
  onPick: (width: number) => void
  /** What the list opens under, as wide as it. */
  anchor: RefObject<HTMLElement | null>
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** A button that lists devices by kind and picks the width of one. */
export function DevicePresetSelect({
  width,
  onPick,
  anchor,
  open,
  onOpenChange,
}: DevicePresetSelectProps) {
  const intl = useIntl()
  const options = useMemo(
    () =>
      DEVICE_PRESETS.map((group) => ({
        groupLabel: groupLabel(intl, group),
        options: group.devices.map((device) => deviceOption(intl, device)),
      })),
    [intl],
  )
  const positionerProps = useMemo(
    () => ({ anchor, align: 'start' as const }),
    [anchor],
  )
  const pick = useCallback(
    (value: number | null) => {
      if (value !== null) onPick(value)
    },
    [onPick],
  )
  return (
    <BaseSelect.Root
      value={width}
      onValueChange={pick}
      open={open}
      onOpenChange={onOpenChange}
    >
      <BaseSelect.Trigger
        className={styles['devices']}
        aria-label={intl.formatMessage(messages.devices)}
      >
        <ChevronDown className={fieldIcon()} />
      </BaseSelect.Trigger>
      <SelectPopup options={options} positionerProps={positionerProps} />
    </BaseSelect.Root>
  )
}
