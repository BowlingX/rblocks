'use client'

import { type CSSProperties, memo, useMemo } from 'react'

import { cva } from 'cva'

import type { OverlayRect } from '../../store.js'

import { rectToStyle } from '../../overlays/rect-style.js'
import styles from './remote-editing-indicator.module.css'

export const EXIT_MS = 300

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
}

export const RemoteEditingIndicator = memo(function RemoteEditingIndicator({
  rect,
  color,
  phase,
  label,
}: RemoteEditingIndicatorProps) {
  const style = useMemo(
    () =>
      ({
        ...rectToStyle(rect),
        '--blocks-collab-color': color,
      }) as CSSProperties,
    [rect, color],
  )
  return (
    <div
      className={indicator({ phase })}
      style={style}
      data-testid="remote-editing-indicator"
    >
      {label ? <span className={styles['chip']}>{label}</span> : null}
    </div>
  )
})
