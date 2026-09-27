import { cva } from 'cva'

import styles from './styles.module.css'

export const popup = cva({
  base: styles['popup'],
  variants: {
    size: {
      sm: styles['sm'],
      md: styles['md'],
      lg: styles['lg'],
      wide: styles['wide'],
      xl: styles['xl'],
    },
  },
  defaultVariants: {
    size: 'md',
  },
})
