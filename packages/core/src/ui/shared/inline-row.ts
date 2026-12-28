import { cva } from 'cva'

import styles from './inline-row.module.css'

/** Items on one line; `spread` moves them to the row's ends. */
export const inlineRow = cva({
  base: styles['inlineRow'],
  variants: {
    spread: { true: styles['spread'] },
  },
})
