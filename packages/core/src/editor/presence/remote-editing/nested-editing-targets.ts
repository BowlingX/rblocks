import type { RemoteEditingTarget } from './remote-editing.js'

import { participantKey } from '../participants.js'

/** An editing target measured in one frame, with the element its marker covers. */
export interface PlacedEditingTarget {
  target: Pick<
    RemoteEditingTarget,
    'name' | 'color' | 'kind' | 'via' | 'path' | 'parallel'
  >
  element: Element
}

function mayShadow(a: PlacedEditingTarget, b: PlacedEditingTarget) {
  return (
    a !== b &&
    !a.target.parallel &&
    participantKey(a.target) === participantKey(b.target)
  )
}

function shadowedOnSameElement(a: PlacedEditingTarget, b: PlacedEditingTarget) {
  return a.target.path === undefined && b.target.path !== undefined
}

function isShadowedBy(a: PlacedEditingTarget, b: PlacedEditingTarget) {
  if (!mayShadow(a, b)) return false
  if (a.element === b.element) return shadowedOnSameElement(a, b)
  return a.element.contains(b.element)
}

/**
 * A participant's broad claims are implied by their more specific ones - a
 * node marker under its own field marker, a parent under a child - so only
 * the innermost marker per participant in a frame remains visible.
 */
export function dropNestedTargets<T extends PlacedEditingTarget>(
  placed: readonly T[],
): T[] {
  return placed.filter(
    (entry) => !placed.some((other) => isShadowedBy(entry, other)),
  )
}
