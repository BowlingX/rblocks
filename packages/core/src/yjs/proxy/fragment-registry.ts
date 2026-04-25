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
