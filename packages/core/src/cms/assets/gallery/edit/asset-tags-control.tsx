'use client'

import { useMemo } from 'react'

import { useIntl } from 'react-intl'

import { createCustomField } from '#schema'
import {
  type CustomControlProps,
  defineCustomControls,
} from '#ui/form/json-form'
import { TagInput } from '#ui/form/tag-input'

import { messages } from './asset-edit-dialog.lang.js'

const NO_TAGS: string[] = []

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
  const inputProps = useMemo(() => ({ onFocus, onBlur }), [onFocus, onBlur])

  return (
    <TagInput
      id={id}
      value={value ?? NO_TAGS}
      onValueChange={onChange}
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
