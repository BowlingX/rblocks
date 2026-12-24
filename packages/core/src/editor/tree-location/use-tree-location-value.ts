'use client'

import { useMemo } from 'react'

import { useIntl } from 'react-intl'

import { useTreeNodeLabel } from '#editor/sidebar/tree-browser/use-tree-node-label.js'
import { withRootOption } from '#ui/tree'

import type {
  TreeLocationNode,
  TreeLocationSource,
  TreeLocationValue,
} from './tree-location-context.js'

import { TREE_ROOT_OPTION_ID } from './tree-location-control.js'
import { messages } from './tree-location.lang.js'

/** Picker value for `location`, with a "Root" option first. */
export function useTreeLocationValue(
  location: TreeLocationSource | null,
): TreeLocationValue | null {
  const intl = useIntl()
  const getNodeLabel = useTreeNodeLabel()
  return useMemo(() => {
    if (!location) return null
    const rootNode: TreeLocationNode = {
      id: TREE_ROOT_OPTION_ID,
      parentId: null,
      hasChildren: false,
      slug: null,
      slugPath: '',
      name: intl.formatMessage(messages.root),
      nodeType: 'root',
    }
    return {
      source: withRootOption(location.dataSource, rootNode),
      getNodeLabel,
      getNodeIcon: (node) =>
        node.id === TREE_ROOT_OPTION_ID
          ? location.rootIcon
          : location.getNodeIcon(node),
      isNodeSelectable: location.isNodeSelectable,
    }
  }, [location, getNodeLabel, intl])
}

/** The slug path new nodes at a location continue: its own, or that of the nearest ancestor with one. */
export function locationSlugPath(
  { source }: TreeLocationValue,
  location: string,
) {
  let node = source.getNode(location)
  while (node && node.slugPath === null) {
    node = node.parentId ? source.getNode(node.parentId) : null
  }
  return node?.slugPath ?? ''
}

/** The nearest selectable ancestor-or-self of `nodeId`, else the root option. */
export function defaultLocation(
  value: TreeLocationValue,
  nodeId: string | null,
) {
  let node = nodeId ? value.source.getNode(nodeId) : null
  while (node) {
    if (value.isNodeSelectable(node)) return node.id
    node = node.parentId ? value.source.getNode(node.parentId) : null
  }
  return TREE_ROOT_OPTION_ID
}
