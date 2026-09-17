'use client'

import type { ComponentProps } from 'react'

import type { Combobox as BaseCombobox } from '@base-ui/react/combobox'

import { useIntl } from 'react-intl'

import { findOptionByValue } from '#ui/form/options.js'

import type { ComboboxOption } from './types.js'

import { messages } from './combobox.lang.js'
import { Input } from './field.js'
import { Chip, ChipLabel, ChipRemove } from './parts.js'

interface SelectedChipsProps<Value> {
  selected: Value[]
  items: readonly ComboboxOption<Value>[]
  unknownValueLabel?: string
  placeholder?: string
  inputProps?: ComponentProps<typeof BaseCombobox.Input>
}

export function SelectedChips<Value>({
  selected,
  items,
  unknownValueLabel,
  placeholder,
  inputProps,
}: SelectedChipsProps<Value>) {
  const intl = useIntl()
  return (
    <>
      {selected.map((value) => {
        const label =
          findOptionByValue(value, items)?.label ??
          unknownValueLabel ??
          String(value)
        return (
          <Chip key={String(value)} aria-label={label}>
            <ChipLabel>{label}</ChipLabel>
            <ChipRemove aria-label={intl.formatMessage(messages.remove)} />
          </Chip>
        )
      })}
      <Input
        placeholder={selected.length > 0 ? undefined : placeholder}
        {...inputProps}
      />
    </>
  )
}
