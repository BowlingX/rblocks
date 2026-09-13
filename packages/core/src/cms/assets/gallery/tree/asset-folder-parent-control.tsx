'use client'

import { useCallback } from 'react'

import { Folder, Images } from 'lucide-react'

import type { CustomControlProps } from '#ui/form/json-form'

import { createCustomField } from '#schema'
import { defineCustomControls } from '#ui/form/json-form'
import { TreeSelect } from '#ui/form/tree-select'

import type { GalleryTreeNode } from './use-asset-gallery-tree.js'

import { GALLERY_ROOT_ID } from '../gallery-state.js'
import { useAssetFolderParent } from './asset-folder-parent-context.js'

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
