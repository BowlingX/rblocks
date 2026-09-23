import { cva, cx } from 'cva'

import { truncate } from '#ui/shared/truncate.js'

import { fieldSurface, fieldText } from './field-surface.js'
import styles from './field-trigger.module.css'

/**
 * Shared cva primitives for select-like field triggers (Combobox, TreeSelect).
 * See `field-trigger.module.css`.
 */

export const fieldRoot = cva({
  base: cx(fieldSurface(), styles['triggerWrapper']),
})
export const fieldChips = cva({
  base: styles['inputArea'],
  variants: { withChips: { true: styles['inputAreaChips'] } },
})
export const fieldTrigger = cva({ base: styles['triggerButton'] })
export const fieldIcon = cva({ base: styles['icon'] })

export const fieldClear = cva({
  base: styles['clearButton'],
  variants: { errorOffset: { true: styles['clearErrorOffset'] } },
})

export const fieldInput = cva({
  base: cx(fieldText(), styles['input']),
  variants: { single: { true: styles['inputSingle'] } },
})

export const fieldValue = cva({
  base: cx(fieldText(), styles['value']),
  variants: { single: { true: styles['valueSingle'] } },
})

export const fieldValueTextClass = truncate()
export const fieldPlaceholderClass = styles['valuePlaceholder']
