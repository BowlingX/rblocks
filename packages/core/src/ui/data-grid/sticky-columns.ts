import { cx } from 'cva'

import { ACTIONS_COLUMN_ID } from './row-actions.js'
import { SELECT_COLUMN_ID } from './select-column.js'
import styles from './styles.module.css'

const STICKY_CLASS: Record<string, string> = {
  [SELECT_COLUMN_ID]: cx(styles['stickyCell'], styles['stickyStart']),
  [ACTIONS_COLUMN_ID]: cx(styles['stickyCell'], styles['stickyEnd']),
}

/** Class names pinning the selection column to the start and the actions column to the end while scrolling. */
export function stickyCellClass(columnId: string) {
  return STICKY_CLASS[columnId]
}
