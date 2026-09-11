import { cx } from 'cva'

import { scrollFade } from '#ui/shared/scroll-fade.js'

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

/**
 * Fades the grid at the edges it can still scroll towards. A pinned column
 * carries its own fade, so the mask skips that edge; the sticky header owns
 * the top edge, so that one only fades without it.
 */
export function scrollFadeClass(
  columnIds: readonly string[],
  stickyHeader: boolean,
) {
  return scrollFade({
    blockStart: !stickyHeader,
    blockEnd: true,
    inlineStart: !columnIds.includes(SELECT_COLUMN_ID),
    inlineEnd: !columnIds.includes(ACTIONS_COLUMN_ID),
  })
}
