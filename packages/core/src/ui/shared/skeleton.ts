import { cva } from 'cva'

import styles from './skeleton.module.css'

/** Shimmering placeholder bar; size it with `width` and let the font size set its height. */
export const skeletonBar = cva({
  base: styles['bar'],
  variants: {
    shape: {
      line: styles['line'],
      control: styles['control'],
      button: styles['button'],
    },
  },
})
