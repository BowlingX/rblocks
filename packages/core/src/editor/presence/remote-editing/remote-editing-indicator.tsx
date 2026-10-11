'use client'

import { type CSSProperties, memo, useMemo } from 'react'

import { cva } from 'cva'

import type { OverlayRect } from '#editor/store.js'

import { rectToStyle } from '#editor/overlays/rect-style.js'
import { EXIT_FADE_MS, useSettleOnTransitionEnd } from '#ui/transition'

import styles from './remote-editing-indicator.module.css'

const EXIT_DURATION = `${EXIT_FADE_MS}ms`

const indicator = cva({
  base: styles['root'],
  variants: {
    phase: { active: '', exiting: styles['phaseExiting'] },
  },
})

export interface RemoteEditingIndicatorProps {
  rect: OverlayRect
  color: string
  phase: 'active' | 'exiting'
  label?: string
  transitionKey: string
  onExited: (key: string) => void
}

export const RemoteEditingIndicator = memo(function RemoteEditingIndicator({
  rect,
  color,
  phase,
  label,
  transitionKey,
  onExited,
}: RemoteEditingIndicatorProps) {
  const style = useMemo(
    () =>
      ({
        ...rectToStyle(rect),
        '--blocks-collab-color': color,
        '--blocks-exit-duration': EXIT_DURATION,
      }) as CSSProperties,
    [rect, color],
  )
  const handleTransitionEnd = useSettleOnTransitionEnd(transitionKey, onExited)
  return (
    <div
      className={indicator({ phase })}
      style={style}
      onTransitionEnd={handleTransitionEnd}
      data-testid="remote-editing-indicator"
    >
      {label ? <span className={styles['chip']}>{label}</span> : null}
    </div>
  )
})
