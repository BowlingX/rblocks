'use client'

import {
  type KeyboardEvent,
  type Ref,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react'

import type { NumberField as BaseNumberField } from '@base-ui/react/number-field'

import { useIntl } from 'react-intl'

import { NumberField } from '#ui/form/number-field'
import { presetForWidth } from '#ui/viewport-presets'
import {
  type FrameSize,
  MAX_VIEWPORT_WIDTH,
  MIN_VIEWPORT_WIDTH,
} from '#viewport'

import { DevicePresetSelect } from './device-preset-select.js'
import { messages } from './frames.lang.js'
import { resizeFrame } from './stored-frames.js'

const numberFormat: Intl.NumberFormatOptions = { useGrouping: false }

/** Commits as leaving the field does, which shows the width that applies, and stays in it. */
function commit(input: HTMLElement) {
  input.blur()
  input.focus()
}

type InputKeyEvent = Parameters<
  NonNullable<BaseNumberField.Input.Props['onKeyDown']>
>[0] &
  KeyboardEvent<HTMLInputElement>

interface FrameWidthFieldProps extends FrameSize {
  className?: string
  inputRef?: Ref<HTMLInputElement>
}

/** A frame's width: a number, which applies as people finish typing it, or a device's from a list. */
export function FrameWidthField({
  id,
  width,
  className,
  inputRef,
}: FrameWidthFieldProps) {
  const intl = useIntl()
  const fieldRef = useRef<HTMLDivElement>(null)
  const [draft, setDraft] = useState<number | null>()
  const [listsDevices, setListsDevices] = useState(false)
  const apply = useCallback(
    (value: number | null) => {
      if (value != null) resizeFrame(id, value)
      setDraft(undefined)
    },
    [id],
  )
  const name = intl.formatMessage(presetForWidth(width).label)
  const inputProps = useMemo(
    () => ({
      'aria-label': intl.formatMessage(messages.widthOf, { name }),
      onKeyDown: (event: InputKeyEvent) => {
        if (event.key === 'Enter') commit(event.currentTarget)
        if (event.key === 'ArrowDown' && event.altKey) {
          event.preventDefault()
          event.preventBaseUIHandler()
          setListsDevices(true)
        }
      },
    }),
    [intl, name],
  )
  return (
    <div ref={fieldRef} className={className}>
      <NumberField
        ref={inputRef}
        min={MIN_VIEWPORT_WIDTH}
        max={MAX_VIEWPORT_WIDTH}
        value={draft === undefined ? width : draft}
        onValueChange={setDraft}
        onValueCommitted={apply}
        format={numberFormat}
        unit={intl.formatMessage(messages.widthUnit)}
        inputProps={inputProps}
        endContent={
          <DevicePresetSelect
            width={width}
            onPick={apply}
            anchor={fieldRef}
            open={listsDevices}
            onOpenChange={setListsDevices}
          />
        }
      />
    </div>
  )
}
