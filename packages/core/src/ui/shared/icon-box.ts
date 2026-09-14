import { cva } from 'cva'

import styles from './icon-box.module.css'

/** Centers an icon and sizes its svg; `sm` is 0.875rem, `md` 1rem. */
export const iconBox = cva({
  base: styles['iconBox'],
  variants: {
    size: { sm: styles['sm'], md: styles['md'] },
  },
  defaultVariants: { size: 'md' },
})
