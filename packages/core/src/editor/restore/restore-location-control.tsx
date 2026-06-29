'use client'

import { type ReactNode, createContext, use, useCallback } from 'react'

import { File, Folder } from 'lucide-react'

import type { DocumentTreeNode } from '#cms/document-tree'
import type { CustomControlProps } from '#ui/form/json-form'
import type { TreeDataSource } from '#ui/tree'

import { defineCustomControls } from '#ui/form/json-form'
import { TreeSelect } from '#ui/form/tree-select'

export const ROOT_OPTION_ID = '__restore_root__'

interface RestoreLocationContextValue {
  source: TreeDataSource<DocumentTreeNode>
  getNodeLabel: (node: DocumentTreeNode) => string
}

const RestoreLocationContext =
  createContext<RestoreLocationContextValue | null>(null)

export function RestoreLocationProvider({
  value,
  children,
}: {
  value: RestoreLocationContextValue
  children: ReactNode
}) {
  return (
    <RestoreLocationContext value={value}>{children}</RestoreLocationContext>
  )
}

function useRestoreLocation() {
  const ctx = use(RestoreLocationContext)
  if (!ctx) {
    throw new Error(
      'restoreLocation control must be rendered within a RestoreLocationProvider',
    )
  }
  return ctx
}

const getNodeIcon = (node: DocumentTreeNode) =>
  node.nodeType === 'folder' ? <Folder /> : <File />

function LocationControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  placeholder,
}: CustomControlProps<string>) {
  const { source, getNodeLabel } = useRestoreLocation()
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
