'use client'

import { useCallback } from 'react'

import type { CustomControlProps } from '#ui/form/json-form'

import { useDocumentNodeIcon } from '#cms/document-tree'
import { defineCustomControls } from '#ui/form/json-form'
import { TreeSelect } from '#ui/form/tree-select'

import { useRestoreLocation } from './restore-location-context.js'

export const ROOT_OPTION_ID = '__restore_root__'

function LocationControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  placeholder,
}: CustomControlProps<string>) {
  const { source, getNodeLabel } = useRestoreLocation()
  const getNodeIcon = useDocumentNodeIcon()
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
      value={value || null}
      onValueChange={handleValueChange}
      placeholder={placeholder}
      showSearch
      disabled={disabled || readOnly}
    />
  )
}

export const restoreControls = defineCustomControls({
  restoreLocation: LocationControl,
})
