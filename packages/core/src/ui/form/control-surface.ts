import { cva } from 'cva'

import styles from './control-surface.module.css'

/**
 * Cursor, focus ring and hover states shared by the toggle controls. Set
 * `--control-surface` to the control's own background.
 */
export const controlSurface = cva({ base: styles['controlSurface'] })
