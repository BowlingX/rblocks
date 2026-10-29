export interface YBranch {
  readonly parent: YBranch | null
  readonly _item: { readonly parentSub: string | null } | null
}

function keyOf(child: YBranch) {
  const key = child._item?.parentSub
  return typeof key === 'string' ? key : null
}

function branchKeyWhere(
  isRoot: (candidate: YBranch) => boolean,
  target: YBranch,
) {
  for (let cursor: YBranch = target; cursor.parent; cursor = cursor.parent) {
    if (isRoot(cursor.parent)) return keyOf(cursor)
  }
  return null
}

/**
 * Key under `root` of the branch a deep-observer event happened in, read off
 * `target`'s parent chain; cheaper than `event.path[0]`, which computes the
 * whole path.
 */
export function eventBranchKey(root: YBranch, target: YBranch) {
  return branchKeyWhere((candidate) => candidate === root, target)
}

/** {@link eventBranchKey} for one callback shared across several observed roots. */
export function eventBranchKeyIn(roots: ReadonlySet<object>, target: YBranch) {
  return branchKeyWhere((candidate) => roots.has(candidate), target)
}

/** {@link eventBranchKey} restricted to targets sitting directly under `root`. */
export function directChildKey(root: YBranch, target: YBranch) {
  return target.parent === root ? keyOf(target) : null
}
