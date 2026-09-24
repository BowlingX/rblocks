'use client'

import { useCallback } from 'react'

import type { CustomControlProps } from '#ui/form/json-form'

import { createCustomField } from '#schema'
import { defineCustomControls } from '#ui/form/json-form'
import { TreeSelect } from '#ui/form/tree-select'

import { useTreeLocation } from './tree-location-context.js'

export const TREE_ROOT_OPTION_ID = '__tree_root__'

/** The parent row id a location value stands for; the root option is `null`. */
export const parentIdOf = (value: string) =>
  !value || value === TREE_ROOT_OPTION_ID ? null : value

function LocationControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  placeholder,
}: CustomControlProps<string>) {
  const { source, getNodeLabel, getNodeIcon, isNodeSelectable } =
    useTreeLocation()
  const handleValueChange = useCallback(
    (next: string | null) => onChange(next ?? ''),
    [onChange],
  )
  return (
    <TreeSelect
      id={id}
      dataSource={source}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getNodeIcon}
      isNodeSelectable={isNodeSelectable}
      value={value || null}
      onValueChange={handleValueChange}
      placeholder={placeholder}
      showSearch
      disabled={disabled || readOnly}
    />
  )
}

export const treeLocationControls = defineCustomControls({
  treeLocation: LocationControl,
})

export const treeLocationField =
  createCustomField<typeof treeLocationControls>()
