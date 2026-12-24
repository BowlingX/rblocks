import { cva } from 'cva'

import styles from './field-layout.module.css'

/**
 * Shared label/control grid for field-shaped rows. See `field-layout.module.css`.
 */

export const fieldGrid = cva({
  base: styles['grid'],
  variants: {
    labelPosition: {
      side: '',
      top: styles['labelTop'],
      hidden: styles['labelTop'],
    },
    multiline: { true: '', false: '' },
  },
  compoundVariants: [
    { labelPosition: 'side', multiline: true, class: styles['multilineSide'] },
  ],
  defaultVariants: { labelPosition: 'side', multiline: false },
})
/** Line under the control, in the control's column. */
export const fieldInfoLine = cva({ base: styles['info'] })
export const fieldControlWrapper = cva({ base: styles['controlWrapper'] })
