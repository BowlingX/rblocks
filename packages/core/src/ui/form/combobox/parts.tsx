'use client'

import type { ComponentProps } from 'react'

import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { cx } from 'cva'
import { X } from 'lucide-react'

import { chipStyles } from '#ui/form/chip'
import { popupSurface } from '#ui/form/popup-surface.js'

/** A chip has no role, so it leaves out the `aria-readonly` Base UI sets in a read-only combobox; ARIA allows it only on form roles. */
function Chip({
  className,
  ...props
}: ComponentProps<typeof BaseCombobox.Chip>) {
  return (
    <BaseCombobox.Chip
      aria-readonly={undefined}
      className={cx(chipStyles['chip'], className)}
      {...props}
    />
  )
}

function ChipLabel({ className, ...props }: ComponentProps<'span'>) {
  return <span className={cx(chipStyles['chipLabel'], className)} {...props} />
}

function ChipRemove({
  className,
  children,
  ...props
}: ComponentProps<typeof BaseCombobox.ChipRemove>) {
  return (
    <BaseCombobox.ChipRemove
      className={cx(chipStyles['chipRemove'], className)}
      {...props}
    >
      {children ?? <X className={chipStyles['chipRemoveIcon']} />}
    </BaseCombobox.ChipRemove>
  )
}

function Popup({
  className,
  ...props
}: ComponentProps<typeof BaseCombobox.Popup>) {
  return (
    <BaseCombobox.Popup
      className={popupSurface({ class: className })}
      {...props}
    />
  )
}

export { Chip, ChipLabel, ChipRemove, Popup }
