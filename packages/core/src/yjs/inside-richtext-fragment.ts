import * as Y from 'yjs'

/**
 * Whether a deep-observer event under `root` happened inside a richtext
 * fragment, where editor bindings render it. An event on the fragment itself
 * did not, as the first text of an empty field changes what renders it.
 */
export function isInsideRichTextFragment(
  root: object,
  target: Y.AbstractType<unknown>,
) {
  let cursor = target.parent
  while (cursor !== null && cursor !== root) {
    if (cursor instanceof Y.XmlFragment) return true
    cursor = cursor.parent
  }
  return false
}
