'use client'

import { type ReactNode, createContext, use, useCallback } from 'react'

import { Folder, Images } from 'lucide-react'

import type { CustomControlProps } from '#ui/form/json-form'
import type { TreeDataSource } from '#ui/tree'

import { createCustomField } from '#schema'
import { defineCustomControls } from '#ui/form/json-form'
import { TreeSelect } from '#ui/form/tree-select'

import type { GalleryTreeNode } from './use-asset-gallery-tree.js'

import { GALLERY_ROOT_ID } from '../gallery-state.js'

interface AssetFolderParentContextValue {
  source: TreeDataSource<GalleryTreeNode>
  getNodeLabel: (node: GalleryTreeNode) => string
}

const AssetFolderParentContext =
  createContext<AssetFolderParentContextValue | null>(null)

export function AssetFolderParentProvider({
  value,
  children,
}: {
  value: AssetFolderParentContextValue
  children: ReactNode
}) {
  return (
    <AssetFolderParentContext value={value}>
      {children}
    </AssetFolderParentContext>
  )
}

function useAssetFolderParent() {
  const ctx = use(AssetFolderParentContext)
  if (!ctx) {
    throw new Error(
      'assetFolderParent control must be rendered within an AssetFolderParentProvider',
    )
  }
  return ctx
}

const getNodeIcon = (node: GalleryTreeNode) =>
  node.nodeType === 'root' ? <Images /> : <Folder />

function ParentControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  placeholder,
  onFocus,
  onBlur,
}: CustomControlProps<string>) {
  const { source, getNodeLabel } = useAssetFolderParent()
  const handleValueChange = useCallback(
    (next: string | null) => onChange(next ?? GALLERY_ROOT_ID),
    [onChange],
  )
  return (
    <TreeSelect
      id={id}
      dataSource={source}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getNodeIcon}
      value={value || GALLERY_ROOT_ID}
      onValueChange={handleValueChange}
      placeholder={placeholder}
      showSearch
      disabled={disabled || readOnly}
      onFocus={onFocus}
      onBlur={onBlur}
    />
  )
}

export const assetFolderParentControls = defineCustomControls({
  assetFolderParent: ParentControl,
})

export const assetFolderParentField =
  createCustomField<typeof assetFolderParentControls>()
