'use client'

import { type ComponentProps, useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import { Combobox, type ComboboxOption } from '#ui/form/combobox'

import { messages } from './tag-input.lang.js'

export interface TagInputProps {
  id?: string
  value: readonly string[]
  onValueChange: (value: string[]) => void
  /** Cleans a typed tag; return an empty string to drop it. Defaults to trimming. */
  normalize?: (tag: string) => string
  placeholder?: string
  emptyMessage?: string
  disabled?: boolean
  readOnly?: boolean
  inputProps?: ComponentProps<typeof Combobox>['inputProps']
}

const trim = (tag: string) => tag.trim()

/** Free-form list of unique tags on top of the creatable multi-select combobox. */
export function TagInput({
  id,
  value,
  onValueChange,
  normalize = trim,
  placeholder,
  emptyMessage,
  disabled,
  readOnly,
  inputProps,
}: TagInputProps) {
  const intl = useIntl()

  const options = useMemo<ComboboxOption[]>(
    () => value.map((tag) => ({ value: tag, label: tag })),
    [value],
  )

  const selected = useMemo(() => [...value], [value])

  const handleValueChange = useCallback(
    (next: string[]) => {
      onValueChange([
        ...new Set(next.map((tag) => normalize(tag)).filter(Boolean)),
      ])
    },
    [onValueChange, normalize],
  )

  return (
    <Combobox
      id={id}
      multiple
      creatable
      options={options}
      value={selected}
      onValueChange={handleValueChange}
      disabled={disabled}
      readOnly={readOnly}
      placeholder={placeholder ?? intl.formatMessage(messages.placeholder)}
      emptyMessage={emptyMessage ?? intl.formatMessage(messages.empty)}
      inputProps={inputProps}
    />
  )
}
