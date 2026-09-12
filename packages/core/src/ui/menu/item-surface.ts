import { cva, cx } from 'cva'

import { menuItemHighlight } from '#ui/shared/menu-item-highlight.js'
import { menuItemRow } from '#ui/shared/menu-item-row.js'

import styles from './styles.module.css'

export const menuItemSurface = cva({
  base: cx(menuItemRow(), styles['item'], menuItemHighlight()),
  variants: {
    tone: {
      default: '',
      destructive: styles['itemDestructive'],
    },
  },
  defaultVariants: { tone: 'default' },
})
