'use client'

import { Field } from '@base-ui/react/field'

import { Input, type InputProps } from '#ui/form/input'

import styles from './styles.module.css'

/** An input in the popup. A field of its own keeps it from becoming the control of the picker's field. */
export function PopupInput(props: InputProps) {
  return (
    <Field.Root className={styles['popupField']}>
      <Input {...props} />
    </Field.Root>
  )
}
