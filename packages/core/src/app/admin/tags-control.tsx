'use client'

import { useMemo } from 'react'

import type { CustomControlProps } from '#ui/form/json-form'

import { TagInput } from '#ui/form/tag-input'

const NO_TAGS: string[] = []

const normalizeDomain = (tag: string) => tag.trim().toLowerCase()

/** Free-form list control; `domains` lowercases what is typed. */
export function TagsControl({
  value,
  onChange,
  onFocus,
  onBlur,
  id,
  disabled,
  readOnly,
  placeholder,
  options,
}: CustomControlProps<string[], { domains: boolean }>) {
  const inputProps = useMemo(() => ({ onFocus, onBlur }), [onFocus, onBlur])
  return (
    <TagInput
      id={id}
      value={value ?? NO_TAGS}
      onValueChange={onChange}
      normalize={options?.domains ? normalizeDomain : undefined}
      disabled={disabled}
      readOnly={readOnly}
      placeholder={placeholder}
      inputProps={inputProps}
    />
  )
}
