'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { CustomControlProps } from '#ui/form/json-form'

import { TreeSelect } from '#ui/form/tree-select'

import type { LinkControlOptions } from '../link/helpers.js'
import type { LinkFieldValue } from '../link/types.js'

import { messages } from './link.lang.js'
import { useLinkTree } from './use-link-tree.js'

export function LinkControl({
  value,
  onChange,
  id,
  disabled,
  readOnly,
  placeholder,
  onFocus,
  onBlur,
  options,
}: CustomControlProps<LinkFieldValue | null, LinkControlOptions>) {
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

  const selectedRowId = useMemo(() => {
    if (!value) return null
    return rowIdByDocumentId.get(value.id) ?? value.id
  }, [value, rowIdByDocumentId])

  const handleValueChange = useCallback(
    (rowId: string | null) => {
      if (rowId === null) {
        onChange(null)
        return
      }
      const next = toLinkValue(rowId)
      if (next) onChange(next)
    },
    [onChange, toLinkValue],
  )

  const getMissingNodeLabel = useCallback(() => {
    if (!value) return ''
    return pending
      ? value.slugPath
      : intl.formatMessage(messages.missing, { path: value.slugPath })
  }, [value, pending, intl])

  return (
    <TreeSelect
      id={id}
      dataSource={dataSource}
      getNodeLabel={getNodeLabel}
      getNodeIcon={getNodeIcon}
      isNodeSelectable={isNodeSelectable}
      getMissingNodeLabel={getMissingNodeLabel}
      defaultExpandedIds={defaultExpandedIds}
      value={selectedRowId}
      onValueChange={handleValueChange}
      placeholder={
        placeholder ?? intl.formatMessage(messages.placeholderSingle)
      }
      disabled={disabled || pending}
      readOnly={readOnly}
      onFocus={onFocus}
      onBlur={onBlur}
      clearable
    />
  )
}
