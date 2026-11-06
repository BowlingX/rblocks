'use client'

import { type CSSProperties, useEffect, useRef } from 'react'

import { maskGutters } from '@rblocks/core/internal/editor/richtext/richtext-overlay/mask-gutters.js'

import type { Rect } from '#protocol'

import { documentRect, WORLD } from '#canvas'

import { useRichtext } from './richtext-context.js'
import styles from './richtext.module.css'

const GUTTERS = ['top', 'bottom', 'left', 'right'] as const

const WORLD_STYLE: CSSProperties = {
  left: WORLD.x,
  top: WORLD.y,
  width: WORLD.width,
  height: WORLD.height,
}

function placeGutters(root: HTMLElement, { x, y, width, height }: Rect) {
  const boxes = maskGutters({ top: y, left: x, width, height })
  for (const [index, box] of boxes.entries()) {
    const element = root.children.item(index) as HTMLElement | null
    if (!element) continue
    element.removeAttribute('style')
    for (const [side, value] of Object.entries(box)) {
      element.style.setProperty(side, `${value}px`)
    }
  }
}

/**
 * Covers the canvas around the field edited in place, so touches and clicks
 * inside it reach its editor and the canvas takes those outside, which end
 * editing. It spans the world, so it moves with it, and follows the field as
 * the overlay measures it.
 */
export function EditMask() {
  const store = useRichtext()
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const place = (rect: Rect | null) => {
      const root = rootRef.current
      if (!root) return
      root.hidden = rect === null
      if (rect) placeGutters(root, documentRect(rect))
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
      {GUTTERS.map((gutter) => (
        <div key={gutter} className={styles['gutter']} role="presentation" />
      ))}
    </div>
  )
}
