import { cva } from 'cva'

import styles from './flush-divider.module.css'

/**
 * A 1px divider on one inline edge. Set `--divider-bleed-start` and
 * `--divider-bleed-end` to let it run through the surrounding padding up to
 * the neighbouring borders.
 */
export const flushDivider = cva({
  base: styles['divider'],
  variants: {
    side: { start: styles['start'], end: styles['end'] },
  },
  defaultVariants: { side: 'end' },
})
