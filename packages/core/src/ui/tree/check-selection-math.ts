import type { TreeDataSource } from './tree-data-source.js'

export type CheckState = 'checked' | 'unchecked' | 'indeterminate'

export function getLeafDescendants(
  dataSource: TreeDataSource,
  nodeId: string,
): string[] {
  const children = dataSource.getChildren(nodeId)
  if (children.length === 0) {
    return [nodeId]
  }
  const leaves: string[] = []
  const seen = new Set<string>()
  const stack = [...children]
  while (stack.length > 0) {
    const current = stack.pop()
    if (current === undefined || seen.has(current)) continue
    seen.add(current)
    const currentChildren = dataSource.getChildren(current)
    if (currentChildren.length === 0) {
      leaves.push(current)
    } else {
      stack.push(...currentChildren)
    }
  }
  return leaves
}

export function combineChildStates(states: readonly CheckState[]): CheckState {
  let allChecked = true
  let anyActive = false
  for (const state of states) {
    if (state !== 'checked') allChecked = false
    if (state !== 'unchecked') anyActive = true
  }
  if (allChecked) return 'checked'
  return anyActive ? 'indeterminate' : 'unchecked'
}

export function computeStateMap(
  dataSource: TreeDataSource,
  rootId: string,
  checkedLeaves: ReadonlySet<string>,
): Map<string, CheckState> {
  const map = new Map<string, CheckState>()
  const seen = new Set<string>()

  function visit(nodeId: string): CheckState {
    if (seen.has(nodeId)) {
      return map.get(nodeId) ?? 'unchecked'
    }
    seen.add(nodeId)

    const children = dataSource.getChildren(nodeId)
    const state: CheckState =
      children.length === 0
        ? checkedLeaves.has(nodeId)
          ? 'checked'
          : 'unchecked'
        : combineChildStates(children.map((childId) => visit(childId)))

    map.set(nodeId, state)
    return state
  }

  for (const childId of dataSource.getChildren(rootId)) {
    visit(childId)
  }
  return map
}

export function toCompactValue(
  stateMap: Map<string, CheckState>,
  dataSource: TreeDataSource,
  rootId: string,
): string[] {
  const result: string[] = []
  for (const [nodeId, state] of stateMap) {
    if (state !== 'checked') continue
    const parentId = dataSource.getParent(nodeId)
    const parentChecked =
      parentId !== null &&
      parentId !== rootId &&
      stateMap.get(parentId) === 'checked'
    if (!parentChecked) {
      result.push(nodeId)
    }
  }
  return result
}

export function deriveLeafSet(
  dataSource: TreeDataSource,
  ids: readonly string[],
): Set<string> {
  const leaves = new Set<string>()
  for (const id of ids) {
    for (const leaf of getLeafDescendants(dataSource, id)) {
      leaves.add(leaf)
    }
  }
  return leaves
}
