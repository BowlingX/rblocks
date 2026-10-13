'use client'

import { useCallback, useMemo } from 'react'

import type { CheckState, TreeDataSource, TreeNode } from '#ui/tree'

import { LeadingCheckbox } from './leading-checkbox.js'

interface UseTreeSelectRowsOptions<TNode extends TreeNode> {
  dataSource: TreeDataSource<TNode>
  isNodeSelectable?: (node: TNode) => boolean
  isNodeDisabled?: (node: TNode) => boolean
  readOnly?: boolean
  multiple: boolean
  singleValue: string | null
  selectSingle: (nodeId: string | null) => void
  toggle: (nodeId: string) => void
  getState: (nodeId: string) => CheckState
  resolveLabel: (nodeId: string) => string
  closePopup: () => void
}

const NEVER_SELECT = () => false

/**
 * Row behavior of the popup tree: which rows can be picked and what picking
 * does.
 */
export function useTreeSelectRows<TNode extends TreeNode>({
  dataSource,
  isNodeSelectable,
  isNodeDisabled,
  readOnly,
  multiple,
  singleValue,
  selectSingle,
  toggle,
  getState,
  resolveLabel,
  closePopup,
}: UseTreeSelectRowsOptions<TNode>) {
  const isSelectable = useCallback(
    (nodeId: string) => {
      if (!isNodeSelectable) return true
      const node = dataSource.getNode(nodeId)
      return node !== null && isNodeSelectable(node)
    },
    [isNodeSelectable, dataSource],
  )

  const isDisabled = useCallback(
    (nodeId: string) => {
      const node = isNodeDisabled && dataSource.getNode(nodeId)
      return Boolean(node && isNodeDisabled(node))
    },
    [isNodeDisabled, dataSource],
  )

  const handleSingleSelect = useCallback(
    (nodeId: string | null) => {
      if (nodeId !== null && !isSelectable(nodeId)) return
      selectSingle(nodeId)
      closePopup()
    },
    [isSelectable, selectSingle, closePopup],
  )

  const handleToggle = useCallback(
    (nodeId: string) => {
      if (isSelectable(nodeId)) toggle(nodeId)
    },
    [isSelectable, toggle],
  )

  const renderNodeLeading = useCallback(
    (nodeId: string) =>
      isSelectable(nodeId) ? (
        <LeadingCheckbox
          nodeId={nodeId}
          label={resolveLabel(nodeId)}
          state={getState(nodeId)}
          onToggle={toggle}
          readOnly={readOnly}
          disabled={isDisabled(nodeId)}
        />
      ) : null,
    [isSelectable, isDisabled, resolveLabel, getState, toggle, readOnly],
  )

  const restrictSelection = isNodeSelectable ? isSelectable : undefined
  const canSelect = readOnly ? NEVER_SELECT : restrictSelection

  const disabledRows = isNodeDisabled ? isDisabled : undefined

  return useMemo(
    () =>
      multiple
        ? {
            canSelect,
            isNodeDisabled: disabledRows,
            renderNodeLeading,
            onNodeActivate: readOnly ? undefined : handleToggle,
          }
        : {
            canSelect,
            isNodeDisabled: disabledRows,
            selectedId: singleValue,
            onSelectChange: handleSingleSelect,
          },
    [
      multiple,
      canSelect,
      disabledRows,
      renderNodeLeading,
      readOnly,
      handleToggle,
      singleValue,
      handleSingleSelect,
    ],
  )
}
