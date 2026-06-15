import type { TreeDataSource, TreeNode } from './tree-data-source.js'

export interface FilterMatches {
  /** Nodes whose label matches the filter text */
  matchingNodes: Set<string>
  /** Ancestors of matching nodes (kept visible + force-expanded) */
  nodesWithMatchingDescendants: Set<string>
  /** Ancestors that should be auto-expanded due to filter matches */
  filterExpandedIds: Set<string>
}

function collectAllNodeIds<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
  rootId: string,
): string[] {
  const result: string[] = []

  function traverse(nodeId: string) {
    result.push(nodeId)
    for (const childId of dataSource.getChildren(nodeId)) {
      traverse(childId)
    }
  }

  for (const childId of dataSource.getChildren(rootId)) {
    traverse(childId)
  }

  return result
}

/**
 * Pre-compute which nodes match the filter and which ancestors must stay
 * visible / expanded to reveal them. Exported for testing.
 */
export function computeFilterMatches<TNode extends TreeNode>(
  dataSource: TreeDataSource<TNode>,
  rootId: string,
  normalizedFilter: string,
  getNodeLabel: (nodeId: string) => string,
): FilterMatches {
  const matchingNodes = new Set<string>()
  const nodesWithMatchingDescendants = new Set<string>()
  const filterExpandedIds = new Set<string>()

  for (const nodeId of collectAllNodeIds(dataSource, rootId)) {
    const label = getNodeLabel(nodeId).toLowerCase()
    if (label.includes(normalizedFilter)) {
      matchingNodes.add(nodeId)
      let parent = dataSource.getParent(nodeId)
      while (parent && parent !== rootId) {
        nodesWithMatchingDescendants.add(parent)
        filterExpandedIds.add(parent)
        parent = dataSource.getParent(parent)
      }
    }
  }

  return { matchingNodes, nodesWithMatchingDescendants, filterExpandedIds }
}

export function isNodeVisibleUnderFilter(
  nodeId: string,
  matches: FilterMatches,
): boolean {
  return (
    matches.matchingNodes.has(nodeId) ||
    matches.nodesWithMatchingDescendants.has(nodeId)
  )
}

export const EMPTY_FILTER_MATCHES: FilterMatches = {
  matchingNodes: new Set(),
  nodesWithMatchingDescendants: new Set(),
  filterExpandedIds: new Set(),
}
