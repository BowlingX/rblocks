export interface YBranch {
  readonly parent: YBranch | null
  readonly _item: { readonly parentSub: string | null } | null
}

function keyOf(child: YBranch): string | null {
  const key = child._item?.parentSub
  return typeof key === 'string' ? key : null
}

function branchKeyWhere(
  isRoot: (candidate: YBranch) => boolean,
  target: YBranch,
): string | null {
  for (let cursor: YBranch = target; cursor.parent; cursor = cursor.parent) {
    if (isRoot(cursor.parent)) return keyOf(cursor)
  }
  return null
}

/**
 * Key under `root` of the branch a deep-observer event happened in — what
 * `event.path[0]` is meant to be.
 *
 * `YEvent.path` cannot be trusted from a deep observer: yjs assigns
 * `currentTarget` and clears the cached `_path` on the shared event objects
 * while walking `changedParentTypes`, but defers every listener call until
 * after that walk. A transaction touching several branches therefore hands the
 * listener paths relative to whichever descendant type was processed last —
 * `[]` for every branch whose own deep observers are registered after the
 * root's. Reading it off `target`'s parent chain at listener time is stable.
 */
export function eventBranchKey(root: YBranch, target: YBranch): string | null {
  return branchKeyWhere((candidate) => candidate === root, target)
}

/** {@link eventBranchKey} for one callback shared across several observed roots. */
export function eventBranchKeyIn(
  roots: ReadonlySet<object>,
  target: YBranch,
): string | null {
  return branchKeyWhere((candidate) => roots.has(candidate), target)
}

/** {@link eventBranchKey} restricted to targets sitting directly under `root`. */
export function directChildKey(root: YBranch, target: YBranch): string | null {
  return target.parent === root ? keyOf(target) : null
}
