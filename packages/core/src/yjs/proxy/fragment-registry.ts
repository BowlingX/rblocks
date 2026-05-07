import * as Y from 'yjs'

let fragmentIdCounter = 0
const fragmentToId = new WeakMap<Y.XmlFragment, string>()
export const idToFragment = new Map<string, WeakRef<Y.XmlFragment>>()
const cleanupRegistry = new FinalizationRegistry<string>((id) => {
  const ref = idToFragment.get(id)
  if (ref && !ref.deref()) {
    idToFragment.delete(id)
  }
})

export function getFragmentId(fragment: Y.XmlFragment): string {
  const cached = fragmentToId.get(fragment)
  if (cached && idToFragment.get(cached)?.deref() === fragment) {
    return cached
  }
  const id = `f${fragmentIdCounter++}`
  fragmentToId.set(fragment, id)
  idToFragment.set(id, new WeakRef(fragment))
  cleanupRegistry.register(fragment, id, fragment)
  return id
}

export function reassignFragmentIds(
  reassignments: Array<{ fragment: Y.XmlFragment; newId: string }>,
) {
  const beingReassigned = new Set<Y.XmlFragment>()
  for (const { fragment } of reassignments) beingReassigned.add(fragment)

  for (const { newId } of reassignments) {
    const occupant = idToFragment.get(newId)?.deref()
    if (occupant && !beingReassigned.has(occupant)) {
      const freshId = `f${fragmentIdCounter++}`
      fragmentToId.set(occupant, freshId)
      idToFragment.set(freshId, new WeakRef(occupant))
      cleanupRegistry.register(occupant, freshId, occupant)
    }
  }

  for (const { fragment, newId } of reassignments) {
    fragmentToId.set(fragment, newId)
    idToFragment.set(newId, new WeakRef(fragment))
    cleanupRegistry.register(fragment, newId, fragment)
  }
}

export function resolveFragmentById(id: string): Y.XmlFragment | null {
  const ref = idToFragment.get(id)
  if (!ref) return null
  const fragment = ref.deref()
  if (!fragment) {
    idToFragment.delete(id)
    return null
  }
  return fragment
}

export type FragmentSnapshot = Y.XmlFragment

export function cloneFragmentChildren(source: Y.XmlFragment) {
  return source.toArray().map((c) => c.clone()) as (Y.XmlElement | Y.XmlText)[]
}

/**
 * Materialise a `Map<ref, FragmentSnapshot>` for the given refs by cloning
 * each registered fragment's children into a fresh `Y.XmlFragment` hosted
 * by a single ad-hoc `Y.Doc`. Refs that don't resolve are skipped.
 */
export function buildFragmentSnapshots(
  refs: Iterable<string>,
): Map<string, FragmentSnapshot> {
  const snapshots = new Map<string, FragmentSnapshot>()
  let tempDoc: Y.Doc | null = null
  for (const ref of refs) {
    const fragment = resolveFragmentById(ref)
    if (!fragment) continue
    tempDoc ??= new Y.Doc()
    const snapshot = tempDoc.getXmlFragment(ref)
    snapshot.insert(0, cloneFragmentChildren(fragment))
    snapshots.set(ref, snapshot)
  }
  return snapshots
}
