'use client'

import { useCallback } from 'react'

import { type TreeNode, useTreeCheckSelection } from '#ui/tree'

import type { TreeSelectProps } from './tree-select.js'

import { useSingleSelect } from './use-single-select.js'

type SingleShape = {
  value?: string | null
  defaultValue?: string | null
  onValueChange?: (value: string | null) => void
}

type MultiShape = {
  value?: string[]
  defaultValue?: string[]
  onValueChange?: (value: string[]) => void
}

const NO_IDS: string[] = []

/**
 * Coordinate single- vs multi-select state for {@link TreeSelect}: single uses a
 * controllable id, multi uses the cascading checkbox selection. Returns one flat
 * surface so the component does not branch on `multiple` for every concern.
 */
export function useTreeSelectState<TNode extends TreeNode>(
  props: TreeSelectProps<TNode>,
  rootId: string,
) {
  const { dataSource, getNodeLabel } = props
  const multiple = props.multiple === true
  const singleProps = props as unknown as SingleShape
  const multiProps = props as unknown as MultiShape

  const single = useSingleSelect(
    multiple,
    singleProps.value,
    singleProps.defaultValue,
    singleProps.onValueChange,
  )

  const selection = useTreeCheckSelection(
    dataSource,
    multiple
      ? {
          rootId,
          value: multiProps.value,
          defaultValue: multiProps.defaultValue,
          onValueChange: multiProps.onValueChange,
        }
      : { rootId },
  )

  const resolveLabel = useCallback(
    (nodeId: string) => {
      const node = dataSource.getNode(nodeId)
      return node ? getNodeLabel(node) : nodeId
    },
    [dataSource, getNodeLabel],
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
