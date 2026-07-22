import { cva } from 'cva'

import { truncate } from '#ui/shared/truncate.js'

import styles from './field-trigger.module.css'

/**
 * Shared cva primitives for select-like field triggers (Combobox, TreeSelect),
 * so the bordered wrapper / input / value / clear / chevron chrome lives in one
 * place. See `field-trigger.module.css`.
 */

export const fieldRoot = cva({ base: styles['triggerWrapper'] })
export const fieldChips = cva({ base: styles['inputArea'] })
export const fieldClear = cva({ base: styles['clearButton'] })
export const fieldTrigger = cva({ base: styles['triggerButton'] })
export const fieldIcon = cva({ base: styles['icon'] })

export const fieldInput = cva({
  base: styles['input'],
  variants: { single: { true: styles['inputSingle'] } },
})

export const fieldValue = cva({
  base: styles['value'],
  variants: { single: { true: styles['valueSingle'] } },
})

export const fieldValueTextClass = truncate()
export const fieldPlaceholderClass = styles['valuePlaceholder']
