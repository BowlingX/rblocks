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
    variant: {
      surface: '',
      bare: styles['bare'],
    },
    overflow: {
      clip: '',
      visible: styles['overflowVisible'],
    },
  },
  defaultVariants: {
    size: 'md',
    variant: 'surface',
    overflow: 'clip',
  },
})
