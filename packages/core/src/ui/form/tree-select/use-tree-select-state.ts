'use client'

import { useCallback } from 'react'

import {
  type TreeDataSource,
  type TreeNode,
  useTreeCheckSelection,
  useTreeIndependentSelection,
} from '#ui/tree'

import type { TreeSelectProps } from './tree-select.js'

import { useSingleSelect } from './use-single-select.js'

type SingleShape = {
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
}

type MultiShape = {
  selectionMode?: 'cascade' | 'independent'
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
}

const NO_IDS: string[] = []

/** Keeps the cascade from walking the whole tree in the other modes. */
const NO_NODES: TreeDataSource = {
  getChildren: () => NO_IDS,
  getParent: () => null,
  getNode: () => null,
}

export type TreeSelectState = ReturnType<typeof useTreeSelectState>

/**
 * Coordinate single- vs multi-select state for {@link TreeSelect}: single uses a
 * controllable id, multi uses the cascading or independent checkbox selection.
 * Returns one flat surface so the component does not branch on `multiple` for
 * every concern.
 */
export function useTreeSelectState<TNode extends TreeNode>(
  props: TreeSelectProps<TNode>,
  rootId: string,
) {
  const { dataSource, getMissingNodeLabel } = props
  const getNodeLabel = props.getSelectedLabel ?? props.getNodeLabel
  const multiple = props.multiple === true
  const singleProps = props as unknown as SingleShape
  const multiProps = props as unknown as MultiShape
  const independentMode = multiple && multiProps.selectionMode === 'independent'
  const cascadeMode = multiple && !independentMode

  const single = useSingleSelect(
    multiple,
    singleProps.value,
    singleProps.defaultValue,
    singleProps.onValueChange,
  )

  const cascade = useTreeCheckSelection(
    cascadeMode ? dataSource : NO_NODES,
    cascadeMode
      ? {
          rootId,
          value: multiProps.value,
          defaultValue: multiProps.defaultValue,
          onValueChange: multiProps.onValueChange,
        }
      : { rootId },
  )

  const independent = useTreeIndependentSelection(
    independentMode
      ? {
          value: multiProps.value,
          defaultValue: multiProps.defaultValue,
          onValueChange: multiProps.onValueChange,
        }
      : {},
  )

  const selection = independentMode ? independent : cascade

  const resolveLabel = useCallback(
    (nodeId: string) => {
      const node = dataSource.getNode(nodeId)
      if (node) return getNodeLabel(node)
      return getMissingNodeLabel ? getMissingNodeLabel(nodeId) : nodeId
    },
    [dataSource, getNodeLabel, getMissingNodeLabel],
  )

  const singleValue = single.value
  const singleLabel = singleValue === null ? null : resolveLabel(singleValue)

  const clear = useCallback(() => {
    if (multiple) {
      selection.clear()
    } else {
      single.select(null)
    }
  }, [multiple, selection, single])

  return {
    multiple,
    singleValue,
    singleLabel,
    selectedIds: multiple ? selection.value : NO_IDS,
    resolveLabel,
    selectSingle: single.select,
    toggle: selection.toggle,
    getState: selection.getState,
    clear,
  }
}
