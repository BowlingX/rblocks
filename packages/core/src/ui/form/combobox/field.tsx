'use client'

import type { ComponentProps } from 'react'

import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { ChevronDown, X } from 'lucide-react'

import {
  fieldChips,
  fieldClear,
  fieldIcon,
  fieldInput,
  fieldRoot,
  fieldTrigger,
} from '#ui/form/field-trigger.js'
import { IconButton } from '#ui/icon-button'

/** The bordered field wrapper; also the anchor for the popup positioner. */
export function Field({ className, ...props }: ComponentProps<'div'>) {
  return <div className={fieldRoot({ class: className })} {...props} />
}

interface InputProps extends ComponentProps<typeof BaseCombobox.Input> {
  /** Apply the single-value layout (fills the field), instead of the chips input. */
  single?: boolean
}

/** The combobox input. */
export function Input({ className, single, ...props }: InputProps) {
  return (
    <BaseCombobox.Input
      className={fieldInput({ single, class: className })}
      {...props}
    />
  )
}

/** Wrapping area for selected chips plus the input (multi-select). */
export function Chips({
  className,
  withChips,
  ...props
}: ComponentProps<typeof BaseCombobox.Chips> & {
  /** Insets the row less so the first chip's label lines up with plain input text. */
  withChips?: boolean
}) {
  return (
    <BaseCombobox.Chips
      className={fieldChips({ withChips, class: className })}
      {...props}
    />
  )
}

interface ClearProps extends Omit<
  ComponentProps<typeof BaseCombobox.Clear>,
  'render'
> {
  /** Accessible label for the clear button. */
  label: string
}

/** Clear button rendered as a muted icon button. */
export function Clear({ label, className, children, ...props }: ClearProps) {
  return (
    <BaseCombobox.Clear
      className={fieldClear({ class: className })}
      render={<IconButton aria-label={label} variant="muted" size="sm" />}
      {...props}
    >
      {children ?? <X />}
    </BaseCombobox.Clear>
  )
}

interface TriggerProps extends ComponentProps<typeof BaseCombobox.Trigger> {
  /** Accessible label for the toggle. */
  label: string
}

/** The chevron toggle button. */
export function Trigger({
  label,
  className,
  children,
  ...props
}: TriggerProps) {
  return (
    <BaseCombobox.Trigger
      className={fieldTrigger({ class: className })}
      aria-label={label}
      {...props}
    >
      {children ?? <ChevronDown className={fieldIcon()} />}
    </BaseCombobox.Trigger>
  )
}
