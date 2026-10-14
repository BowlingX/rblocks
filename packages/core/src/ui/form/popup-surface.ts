import { cva } from 'cva'

import styles from './popup-surface.module.css'

/**
 * Shared chrome for floating popups (border, elevation, enter/exit animation).
 * Compose per-popup sizing via the `class` arg: `popupSurface({ class: styles.popup })`.
 */
export const popupSurface = cva({
  base: styles['surface'],
  variants: { list: { true: styles['list'] } },
})

/** The scrolling item list inside a `popupSurface({ list: true })` popup. */
export const popupList = cva({ base: styles['items'] })

/** Positioner wrapper for list-style popups. */
export const popupPositioner = cva({ base: styles['positioner'] })

/** Keeps a popup below or above its anchor, so a height-capped popup scrolls within the available space. */
export const DROPDOWN_COLLISION_AVOIDANCE = {
  fallbackAxisSide: 'none',
} as const
