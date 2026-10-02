import { cva } from 'cva'

import styles from './scroll-fade.module.css'

/** Edge fade inside a `container-type: scroll-state` scroller, tuned via `--scroll-fade-*`. */
export const scrollFade = cva({
  base: styles['fade'],
  variants: {
    edge: {
      inlineStart: styles['inlineStart'],
      inlineEnd: styles['inlineEnd'],
      blockStart: styles['blockStart'],
      blockEnd: styles['blockEnd'],
    },
  },
})
