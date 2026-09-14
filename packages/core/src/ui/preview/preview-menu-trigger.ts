import { cx } from 'cva'

import { fieldSurface, fieldText } from '#ui/form/field-surface.js'

import styles from './styles.module.css'

export function menuTriggerClassName(className?: string) {
  return cx(fieldSurface(), fieldText(), styles['deviceTrigger'], className)
}
