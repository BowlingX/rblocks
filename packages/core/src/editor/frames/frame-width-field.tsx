'use client'

import { type KeyboardEvent, useCallback, useMemo, useState } from 'react'

import { useIntl } from 'react-intl'

import { NumberField } from '#ui/form/number-field'
import { VIEWPORT_PRESET_BY_ID } from '#ui/viewport-presets'
import {
  type FrameSize,
  MAX_VIEWPORT_WIDTH,
  MIN_VIEWPORT_WIDTH,
  viewportForWidth,
} from '#viewport'

import { messages } from './frames.lang.js'
import styles from './frames.module.css'
import { resizeFrame } from './stored-frames.js'

const numberFormat: Intl.NumberFormatOptions = { useGrouping: false }

/** Commits as leaving the field does, which shows the width that applies, and stays in it. */
function commitOnEnter({ key, currentTarget }: KeyboardEvent<HTMLElement>) {
  if (key !== 'Enter') return
  currentTarget.blur()
  currentTarget.focus()
}

/** A frame's width, which applies as people finish typing it. */
export function FrameWidthField({ id, width }: FrameSize) {
  const intl = useIntl()
  /** What the field holds while people type, null once emptied. */
  const [draft, setDraft] = useState<number | null>()
  const commit = useCallback(
    (value: number | null) => {
      if (value != null) resizeFrame(id, value)
      setDraft(undefined)
    },
    [id],
  )
  const name = intl.formatMessage(
    VIEWPORT_PRESET_BY_ID[viewportForWidth(width)].label,
  )
  const inputProps = useMemo(
    () => ({
      'aria-label': intl.formatMessage(messages.widthOf, { name }),
      onKeyDown: commitOnEnter,
    }),
    [intl, name],
  )
  return (
    <NumberField
      className={styles['width']}
      min={MIN_VIEWPORT_WIDTH}
      max={MAX_VIEWPORT_WIDTH}
      value={draft === undefined ? width : draft}
      onValueChange={setDraft}
      onValueCommitted={commit}
      format={numberFormat}
      unit={intl.formatMessage(messages.widthUnit)}
      inputProps={inputProps}
    />
  )
}
