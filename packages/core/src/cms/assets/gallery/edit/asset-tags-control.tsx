'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import { createCustomField } from '#schema'
import { Combobox, type ComboboxOption } from '#ui/form/combobox'
import {
  type CustomControlProps,
  defineCustomControls,
} from '#ui/form/json-form'

import { messages } from './asset-edit-dialog.lang.js'

function AssetTagsControl({
  value,
  onChange,
  onFocus,
  onBlur,
  id,
  disabled,
  readOnly,
  placeholder,
}: CustomControlProps<string[]>) {
  const intl = useIntl()
  const tags = useMemo(() => value ?? [], [value])

  const options = useMemo<ComboboxOption[]>(
    () => tags.map((tag) => ({ value: tag, label: tag })),
    [tags],
  )

  const handleValueChange = useCallback(
    (next: string[]) => {
      onChange([...new Set(next.map((tag) => tag.trim()).filter(Boolean))])
    },
    [onChange],
  )

  const inputProps = useMemo(() => ({ onFocus, onBlur }), [onFocus, onBlur])

  return (
    <Combobox
      id={id}
      multiple
      creatable
      options={options}
      value={tags}
      onValueChange={handleValueChange}
      disabled={disabled}
      readOnly={readOnly}
      placeholder={placeholder ?? intl.formatMessage(messages.tagsPlaceholder)}
      emptyMessage={intl.formatMessage(messages.tagsEmpty)}
      inputProps={inputProps}
    />
  )
}

export const assetTagsControls = defineCustomControls({
  assetTags: AssetTagsControl,
})

export const assetTagsCustomField =
  createCustomField<typeof assetTagsControls>()
