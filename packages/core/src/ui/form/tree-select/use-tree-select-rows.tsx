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

function useNodePredicate<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
  predicate: ((node: TNode) => boolean) | undefined,
  fallback: boolean,
) {
  return useCallback(
    (nodeId: string) => {
      if (!predicate) return fallback
      const node = dataSource.getNode(nodeId)
      return node !== null && predicate(node)
    },
    [predicate, dataSource, fallback],
  )
}

function useCheckboxRows<TNode extends TreeNode>(
  { readOnly, toggle, getState, resolveLabel }: UseTreeSelectRowsOptions<TNode>,
  isSelectable: (nodeId: string) => boolean,
  isDisabled: (nodeId: string) => boolean,
) {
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

  return useMemo(
    () => ({
      renderNodeLeading,
      onNodeActivate: readOnly ? undefined : handleToggle,
    }),
    [renderNodeLeading, readOnly, handleToggle],
  )
}

/**
 * Row behavior of the popup tree: which rows can be picked and what picking
 * does.
 */
export function useTreeSelectRows<TNode extends TreeNode>(
  options: UseTreeSelectRowsOptions<TNode>,
) {
  const { dataSource, isNodeSelectable, isNodeDisabled, readOnly, multiple } =
    options
  const { singleValue, selectSingle, closePopup } = options
  const isSelectable = useNodePredicate(dataSource, isNodeSelectable, true)
  const isDisabled = useNodePredicate(dataSource, isNodeDisabled, false)
  const checkboxRows = useCheckboxRows(options, isSelectable, isDisabled)

  const handleSingleSelect = useCallback(
    (nodeId: string | null) => {
      if (nodeId !== null && !isSelectable(nodeId)) return
      selectSingle(nodeId)
      closePopup()
    },
    [isSelectable, selectSingle, closePopup],
  )

  const restrictSelection = isNodeSelectable ? isSelectable : undefined
  const canSelect = readOnly ? NEVER_SELECT : restrictSelection
  const disabledRows = isNodeDisabled ? isDisabled : undefined

  return useMemo(
    () =>
      multiple
        ? { canSelect, isNodeDisabled: disabledRows, ...checkboxRows }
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
      checkboxRows,
      singleValue,
      handleSingleSelect,
    ],
  )
}
