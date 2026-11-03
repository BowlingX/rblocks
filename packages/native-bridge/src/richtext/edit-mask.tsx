'use client'

import { useEffect, useRef } from 'react'

import type { Rect } from '#protocol'

import { useRichtext } from './richtext-context.js'
import styles from './richtext.module.css'

const GUTTERS = ['top', 'bottom', 'left', 'right'] as const

type Gutter = (typeof GUTTERS)[number]

function gutterBoxes({ x, y, width, height }: Rect) {
  const left = Math.max(x, 0)
  const top = Math.max(y, 0)
  return {
    top: { left: 0, right: 0, top: 0, height: top },
    bottom: { left: 0, right: 0, top: y + height, bottom: 0 },
    left: { left: 0, top: y, width: left, height },
    right: { left: x + width, right: 0, top: y, height },
  } satisfies Record<Gutter, Record<string, number>>
}

function placeGutters(root: HTMLElement, rect: Rect) {
  const boxes = gutterBoxes(rect)
  for (const [index, gutter] of GUTTERS.entries()) {
    const element = root.children.item(index) as HTMLElement | null
    if (!element) continue
    element.removeAttribute('style')
    for (const [side, value] of Object.entries(boxes[gutter])) {
      element.style.setProperty(side, `${value}px`)
    }
  }
}

/**
 * Covers the canvas around the field edited in place, so touches and clicks
 * inside it reach its editor and the canvas takes those outside, which end
 * editing. Follows the field as the overlay measures it.
 */
export function EditMask() {
  const store = useRichtext()
  const rootRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const place = (rect: Rect | null) => {
      const root = rootRef.current
      if (!root) return
      root.hidden = rect === null
      if (rect) placeGutters(root, rect)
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
      hidden
      data-testid="edit-mask"
    >
      {GUTTERS.map((gutter) => (
        <div key={gutter} className={styles['gutter']} role="presentation" />
      ))}
    </div>
  )
}
