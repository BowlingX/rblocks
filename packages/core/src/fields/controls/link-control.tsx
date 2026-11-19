'use client'

import { useCallback, useMemo } from 'react'

import { useIntl } from 'react-intl'

import type { CustomControlProps } from '#ui/form/json-form'

import { TreeSelect } from '#ui/form/tree-select'

import type { LinkControlOptions } from '../link/helpers.js'
import type { LinkFieldValue } from '../link/types.js'

import { messages } from './link.lang.js'
import { missingLinkLabel, useLinkTree } from './use-link-tree.js'

export function LinkControl(
  props: CustomControlProps<LinkFieldValue | null, LinkControlOptions>,
) {
  const { value, onChange, placeholder } = props
  const intl = useIntl()
  const { selectProps, pending, rowIdByDocumentId, toLinkValue } =
    useLinkTree(props)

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

  const getMissingNodeLabel = useCallback(
    () => (value ? missingLinkLabel(intl, value, pending) : ''),
    [value, intl, pending],
  )

  return (
    <TreeSelect
      {...selectProps}
      getMissingNodeLabel={getMissingNodeLabel}
      value={selectedRowId}
      onValueChange={handleValueChange}
      placeholder={
        placeholder ?? intl.formatMessage(messages.placeholderSingle)
      }
    />
  )
}
