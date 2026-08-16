import { cva } from 'cva'

import styles from './popup-surface.module.css'

/**
 * Shared chrome for floating popups (border, elevation, enter/exit animation).
 * Compose per-popup sizing via the `class` arg: `popupSurface({ class: styles.popup })`.
 */
export const popupSurface = cva({ base: styles['surface'] })

/**
 * Positioner wrapper for list-style popups. TreeSelect keeps its own — its
 * popup holds a search input and a selectable tree, so it must stay selectable.
 */
export const popupPositioner = cva({ base: styles['positioner'] })
