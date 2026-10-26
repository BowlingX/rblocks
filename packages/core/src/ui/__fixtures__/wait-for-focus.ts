import { waitFor } from 'storybook/test'

import { nextFrame } from './pointer-events.js'

function expectFocusWithin(element: Element) {
  const focused = element.ownerDocument.activeElement
  if (!element.contains(focused)) {
    throw new Error(`focus is outside the element, on <${focused?.localName}>`)
  }
}

/**
 * Resolves with `element` once focus is inside it and stays there for a frame.
 * Base UI popups and tiptap editors take focus a frame after they open, and a
 * popup whose focused content is replaced focuses itself again a frame later,
 * so interacting earlier races those focus moves.
 */
export async function waitForFocusWithin<T extends Element>(element: T) {
  await waitFor(async () => {
    expectFocusWithin(element)
    await nextFrame(element.ownerDocument.defaultView!)
    expectFocusWithin(element)
  })
  return element
}
