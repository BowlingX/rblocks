'use client'

import { useCallback, useMemo } from 'react'

import { compact } from 'es-toolkit'
import { useIntl } from 'react-intl'

import type { CustomControlProps } from '#ui/form/json-form'

import { TreeSelect } from '#ui/form/tree-select'

import type { LinkControlOptions } from '../link/helpers.js'
import type { LinkFieldValue } from '../link/types.js'

import { messages } from './link.lang.js'
import { missingLinkLabel, useLinkTree } from './use-link-tree.js'

const NO_ITEMS: LinkFieldValue[] = []

export function LinkListControl(
  props: CustomControlProps<LinkFieldValue[], LinkControlOptions>,
) {
  const { value, onChange, placeholder } = props
  const intl = useIntl()
  const { selectProps, pending, rowIdByDocumentId, toLinkValue } =
    useLinkTree(props)
  const items = value ?? NO_ITEMS

  const itemByDocumentId = useMemo(
    () => new Map(items.map((item) => [item.id, item])),
    [items],
  )

  const selectedRowIds = useMemo(
    () => items.map((item) => rowIdByDocumentId.get(item.id) ?? item.id),
    [items, rowIdByDocumentId],
  )

  const { dataSource } = selectProps
  const handleValueChange = useCallback(
    (rowIds: string[]) =>
      onChange(
        compact(
          rowIds.map(
            (rowId) =>
              itemByDocumentId.get(
                dataSource.getNode(rowId)?.documentId ?? rowId,
              ) ?? toLinkValue(rowId),
          ),
        ),
      ),
    [dataSource, itemByDocumentId, toLinkValue, onChange],
  )

  const getMissingNodeLabel = useCallback(
    (nodeId: string) => {
      const item = itemByDocumentId.get(nodeId)
      return item ? missingLinkLabel(intl, item, pending) : nodeId
    },
    [itemByDocumentId, intl, pending],
  )

  return (
    <TreeSelect
      multiple
      selectionMode="independent"
      {...selectProps}
      getMissingNodeLabel={getMissingNodeLabel}
      value={selectedRowIds}
      onValueChange={handleValueChange}
      placeholder={
        placeholder ?? intl.formatMessage(messages.placeholderMultiple)
      }
    />
  )
}
