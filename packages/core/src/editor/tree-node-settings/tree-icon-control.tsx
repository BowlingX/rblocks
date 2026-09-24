'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { CustomControlProps } from '#ui/form/json-form'

import { isTreeIconKey, TREE_ICON_KEYS, TREE_ICONS } from '#cms/tree-core'
import { createCustomField } from '#schema'
import { defineCustomControls } from '#ui/form/json-form'
import { Select } from '#ui/form/select'

import { treeIconMessages } from './tree-icon.lang.js'

function TreeIconControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  placeholder,
}: CustomControlProps<string>) {
  const intl = useIntl()
  const options = useMemo(
    () =>
      TREE_ICON_KEYS.map((key) => {
        const Icon = TREE_ICONS[key]
        return {
          value: key,
          label: (
            <>
              <Icon aria-hidden />
              {intl.formatMessage(treeIconMessages[key])}
            </>
          ),
        }
      }),
    [intl],
  )
  const handleValueChange = useCallback(
    (next: string | null) => onChange(next ?? ''),
    [onChange],
  )
  const handleClear = useCallback(() => onChange(''), [onChange])
  return (
    <Select
      id={id}
      options={options}
      value={value && isTreeIconKey(value) ? value : null}
      onValueChange={handleValueChange}
      clearable
      onClear={handleClear}
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readOnly}
    />
  )
}

export const treeIconControls = defineCustomControls({
  treeIcon: TreeIconControl,
})

export const treeIconField = createCustomField<typeof treeIconControls>()
