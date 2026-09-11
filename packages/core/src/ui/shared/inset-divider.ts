import { cva } from 'cva'

import styles from './inset-divider.module.css'

/** A 1px divider on one inline edge that stops short of the block edges. */
export const insetDivider = cva({
  base: styles['divider'],
  variants: {
    side: { start: styles['start'], end: styles['end'] },
  },
  defaultVariants: { side: 'end' },
})
