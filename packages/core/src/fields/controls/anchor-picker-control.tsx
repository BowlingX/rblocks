'use client'

import {
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useMemo,
} from 'react'

import { useIntl } from 'react-intl'

import { ANCHORS, type Anchor, anchorPoint } from '#cms/assets/anchor.js'
import { ANCHOR_CONTROL_NAME } from '#fields/asset/control-names.js'
import {
  type CustomControlProps,
  defineCustomControls,
} from '#ui/form/json-form'
import { IconButton } from '#ui/icon-button'

import { messages } from './anchor-picker.lang.js'
import styles from './anchor-picker.module.css'

export interface AnchorPickerOptions extends Record<string, unknown> {
  /** Positions that may be chosen; absent allows all. */
  allowed?: readonly Anchor[]
  /** The position in effect while none is chosen, marked with a muted dot. */
  inherited?: Anchor | null
}

function readingRank(anchor: Anchor) {
  const { x, y } = anchorPoint(anchor)
  return y * 3 + x
}

const READING_ORDER = ANCHORS.toSorted(
  (a, b) => readingRank(a) - readingRank(b),
)

const CELL_STYLES = Object.fromEntries(
  ANCHORS.map((anchor) => {
    const { x, y } = anchorPoint(anchor)
    return [anchor, { gridColumn: x * 2 + 1, gridRow: y * 2 + 1 }]
  }),
) as Record<Anchor, { gridColumn: number; gridRow: number }>

const STEPS: Record<string, { axis: 'x' | 'y'; sign: 1 | -1 }> = {
  ArrowRight: { axis: 'x', sign: 1 },
  ArrowLeft: { axis: 'x', sign: -1 },
  ArrowDown: { axis: 'y', sign: 1 },
  ArrowUp: { axis: 'y', sign: -1 },
}

function nextInDirection(
  from: Anchor,
  key: string,
  enabled: readonly Anchor[],
) {
  const step = STEPS[key]
  if (!step) return
  const cross = step.axis === 'x' ? 'y' : 'x'
  const origin = anchorPoint(from)
  const ahead = enabled.filter((anchor) => {
    const point = anchorPoint(anchor)
    return (
      point[cross] === origin[cross] &&
      (point[step.axis] - origin[step.axis]) * step.sign > 0
    )
  })
  const distance = (anchor: Anchor) =>
    Math.abs(anchorPoint(anchor)[step.axis] - origin[step.axis])
  return ahead.toSorted((a, b) => distance(a) - distance(b))[0]
}

function edgeTarget(key: string, enabled: readonly Anchor[]) {
  if (key === 'Home') return enabled[0]
  if (key === 'End') return enabled.at(-1)
}

/** A 3x3 grid of radios choosing a compass position; pressing the chosen one again clears it. */
function AnchorPickerControl({
  value,
  onChange,
  onFocus,
  onBlur,
  id,
  disabled,
  readOnly,
  options,
}: CustomControlProps<Anchor, AnchorPickerOptions>) {
  const intl = useIntl()
  const locked = disabled || readOnly
  const allowed = options?.allowed
  const enabled = useMemo(
    () =>
      locked
        ? []
        : READING_ORDER.filter(
            (anchor) => !allowed || allowed.includes(anchor),
          ),
    [locked, allowed],
  )
  const inherited = value ? null : options?.inherited
  const tabStop =
    [value, inherited].find((anchor) => anchor && enabled.includes(anchor)) ??
    enabled[0]

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      const from = event.currentTarget.value as Anchor
      const target =
        nextInDirection(from, event.key, enabled) ??
        edgeTarget(event.key, enabled)
      if (!target) return
      event.preventDefault()
      event.currentTarget.parentElement
        ?.querySelector<HTMLButtonElement>(`[value="${target}"]`)
        ?.focus()
    },
    [enabled],
  )
  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      const anchor = event.currentTarget.value as Anchor
      onChange((anchor === value ? undefined : anchor) as Anchor)
    },
    [value, onChange],
  )

  return (
    <div
      role="radiogroup"
      className={styles['grid']}
      aria-disabled={locked || undefined}
    >
      {READING_ORDER.map((anchor) => (
        <IconButton
          key={anchor}
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a native radio cannot be cleared by pressing it again
          role="radio"
          id={anchor === tabStop ? id : undefined}
          value={anchor}
          className={styles['cell']}
          style={CELL_STYLES[anchor]}
          aria-checked={anchor === value}
          aria-label={intl.formatMessage(messages[anchor])}
          data-inherited={anchor === inherited || undefined}
          disabled={!enabled.includes(anchor)}
          tabIndex={anchor === tabStop ? 0 : -1}
          onClick={handleClick}
          onKeyDown={handleKeyDown}
          onFocus={onFocus}
          onBlur={onBlur}
        >
          <span className={styles['ring']} />
        </IconButton>
      ))}
    </div>
  )
}

export const anchorControls = defineCustomControls({
  [ANCHOR_CONTROL_NAME]: AnchorPickerControl,
})

export type AnchorControls = typeof anchorControls
