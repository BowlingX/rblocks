import { cva, cx } from 'cva'

import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'

import styles from './styles.module.css'

export const menuItemSurface = cva({
  base: cx(styles['item'], menuItemHighlight()),
  variants: {
    tone: {
      default: '',
      destructive: styles['itemDestructive'],
    },
  },
  defaultVariants: { tone: 'default' },
})
