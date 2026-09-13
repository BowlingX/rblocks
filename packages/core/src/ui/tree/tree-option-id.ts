/** DOM id for a tree row, used for `aria-activedescendant` wiring. */
export function getTreeOptionId(treeId: string, nodeId: string) {
  return `${treeId}-option-${nodeId}`
}
