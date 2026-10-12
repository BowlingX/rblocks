'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { CustomControlProps } from '#ui/form/json-form'

import { TreeSelect } from '#ui/form/tree-select'

import type { LinkControlOptions } from '../link/helpers.js'
import type { LinkFieldValue } from '../link/types.js'

import { messages } from './link.lang.js'
import { useLinkTree } from './use-link-tree.js'

const NO_ITEMS: LinkFieldValue[] = []

export function LinkListControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  placeholder,
  onFocus,
  onBlur,
  options,
}: CustomControlProps<LinkFieldValue[], LinkControlOptions>) {
  const intl = useIntl()
  const {
    dataSource,
    pending,
    getNodeLabel,
    getNodeIcon,
    rowIdByDocumentId,
    defaultExpandedIds,
    isNodeSelectable,
    toLinkValue,
  } = useLinkTree(options)
  const items = value ?? NO_ITEMS

  const itemByDocumentId = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  )

  const selectedRowIds = useMemo(
    () => items.map((item) => rowIdByDocumentId.get(item.id) ?? item.id),
    [items, rowIdByDocumentId],
  )

  const handleValueChange = useCallback(
    (rowIds: string[]) => {
      const next: LinkFieldValue[] = []
      for (const rowId of rowIds) {
        const node = dataSource.getNode(rowId)
        const documentId = node?.documentId ?? rowId
        const existing = itemByDocumentId.get(documentId)
        if (existing) {
          next.push(existing)
          continue
        }
        const fresh = toLinkValue(rowId)
        if (fresh) next.push(fresh)
      }
      onChange(next)
    },
    [dataSource, itemByDocumentId, toLinkValue, onChange],
  )

  const getMissingNodeLabel = useCallback(
    (nodeId: string) => {
      const item = itemByDocumentId.get(nodeId)
      if (!item) return nodeId
      return pending
        ? item.slugPath
        : intl.formatMessage(messages.missing, { path: item.slugPath })
    },
    [itemByDocumentId, pending, intl],
  )

  return (
    <TreeSelect
      multiple
      selectionMode="independent"
      id={id}
      dataSource={dataSource}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getNodeIcon}
      isNodeSelectable={isNodeSelectable}
      getMissingNodeLabel={getMissingNodeLabel}
      defaultExpandedIds={defaultExpandedIds}
      value={selectedRowIds}
      onValueChange={handleValueChange}
      placeholder={
        placeholder ?? intl.formatMessage(messages.placeholderMultiple)
      }
      disabled={disabled || pending}
      readOnly={readOnly}
      onFocus={onFocus}
      onBlur={onBlur}
      clearable
    />
  )
}
