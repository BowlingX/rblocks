'use client'

import { type CSSProperties, useEffect, useRef } from 'react'

import type { Rect } from '#protocol'

import { documentRect, WORLD } from '#canvas'

import { useRichtext } from './richtext-context.js'
import styles from './richtext.module.css'

const GUTTERS: Record<string, CSSProperties> = {
  top: { gridArea: '1 / 1 / 2 / -1' },
  left: { gridArea: '2 / 1' },
  right: { gridArea: '2 / 3' },
  bottom: { gridArea: '3 / 1 / 4 / -1' },
}

const WORLD_STYLE: CSSProperties = {
  left: WORLD.x,
  top: WORLD.y,
  width: WORLD.width,
  height: WORLD.height,
}

function gridAround({ x, y, width, height }: Rect) {
  const rows = `${Math.max(y, 0)}px ${height}px 1fr`
  return `${rows} / ${Math.max(x, 0)}px ${width}px 1fr`
}

/**
 * Covers the canvas around the field edited in place, so touches and clicks
 * inside it reach its editor and the canvas takes those outside, which end
 * editing. It spans the world, so it moves with it, and follows the field as
 * the overlay measures it. The gutters stay in flow: WebKit gives a positioned
 * one a layer, and the whole mask tiles to draw it.
 */
export function EditMask() {
  const store = useRichtext()
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const place = (rect: Rect | null) => {
      const root = rootRef.current
      if (!root) return
      root.hidden = rect === null
      if (rect) root.style.gridTemplate = gridAround(documentRect(rect))
    }
    place(store.getState().fieldRect)
    return store.subscribe((state, previous) => {
      if (state.fieldRect !== previous.fieldRect) place(state.fieldRect)
    })
  }, [store])
  return (
    <div
      ref={rootRef}
      className={styles['mask']}
      style={WORLD_STYLE}
      hidden
      data-testid="edit-mask"
    >
      {Object.entries(GUTTERS).map(([gutter, style]) => (
        <div
          key={gutter}
          className={styles['gutter']}
          style={style}
          role="presentation"
        />
      ))}
    </div>
  )
}
