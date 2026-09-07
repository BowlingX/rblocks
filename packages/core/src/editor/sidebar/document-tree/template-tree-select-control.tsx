'use client'

import { useCallback, useMemo } from 'react'

import { Folder, LayoutTemplate } from 'lucide-react'

import {
  createTemplateTreeDataSource,
  type TemplateTreeNode,
  templateTreeDescriptor,
} from '#cms/template-tree'
import { useTreeData } from '#cms/tree-core'
import { useTreeNodeLabel } from '#editor/sidebar/tree-browser'
import { createCustomField } from '#schema'
import {
  type CustomControlProps,
  defineCustomControls,
} from '#ui/form/json-form'
import { TreeSelect } from '#ui/form/tree-select'

const getNodeIcon = (node: TemplateTreeNode) =>
  node.nodeType === 'folder' ? <Folder /> : <LayoutTemplate />

function TemplateTreeSelectControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  placeholder,
  onFocus,
  onBlur,
}: CustomControlProps<string>) {
  const { dataSource, allNodes } = useTreeData(
    templateTreeDescriptor,
    undefined,
    'cache-first',
  )
  const resolvedDataSource = useMemo(
    () => dataSource ?? createTemplateTreeDataSource([], 'root'),
    [dataSource],
  )
  const getNodeLabel = useTreeNodeLabel()

  const selectedRowId = useMemo(() => {
    if (!value) return null
    const match = allNodes.find(
      (node) => node.__typename === 'Template' && node.documentId === value,
    )
    return match?.rowId ?? null
  }, [value, allNodes])

  const handleValueChange = useCallback(
    (rowId: string | null) => {
      if (!rowId) {
        onChange('')
        return
      }
      const node = resolvedDataSource.getNode(rowId)
      if (node?.nodeType === 'template' && node.documentId) {
        onChange(node.documentId)
      }
    },
    [resolvedDataSource, onChange],
  )

  return (
    <TreeSelect
      id={id}
      dataSource={resolvedDataSource}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getNodeIcon}
      value={selectedRowId}
      onValueChange={handleValueChange}
      placeholder={placeholder}
      disabled={disabled}
      readOnly={readOnly}
      onFocus={onFocus}
      onBlur={onBlur}
      clearable
    />
  )
}

export const templateControls = defineCustomControls({
  templateTreeSelect: TemplateTreeSelectControl,
})

export const templateCustomField = createCustomField<typeof templateControls>()
