import { cva } from 'cva'

import styles from './field-surface.module.css'

/**
 * Shared bordered chrome and text style for form controls.
 * See `field-surface.module.css`.
 */

export const fieldSurface = cva({
  base: styles['surface'],
  variants: { tone: { input: '', card: styles['toneCard'] } },
  defaultVariants: { tone: 'input' },
})

export const fieldText = cva({
  base: styles['text'],
  variants: { size: { sm: '', lg: styles['textLg'] } },
  defaultVariants: { size: 'sm' },
})
