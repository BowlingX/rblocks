import { expect, userEvent, waitFor, within } from 'storybook/test'

function hasSelectionInside(editor: HTMLElement): boolean {
  const selection = editor.ownerDocument.getSelection()
  return (
    selection !== null &&
    !selection.isCollapsed &&
    selection.anchorNode !== null &&
    editor.contains(selection.anchorNode)
  )
}

/**
 * Locates the editor's contenteditable inside `canvasElement`, finds the
 * line containing `textPattern`, and triple-clicks it to select that
 * line — the canonical setup for play-mode tests of the bubble-menu /
 * toolbar widgets.
 *
 * The click is verified and retried on a freshly queried node: ProseMirror
 * re-renders the line while marks and decorations settle, and a click
 * landing on a node detached by that churn is silently swallowed.
 *
 * Returns the contenteditable element so callers can run further
 * assertions (e.g. checking inserted markup after a toolbar click).
 */
export async function selectEditorLine(
  canvasElement: HTMLElement,
  textPattern: RegExp,
): Promise<HTMLElement> {
  const user = userEvent.setup()
  const canvas = within(canvasElement)
  const editor = await waitFor(() => {
    const el = canvasElement.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )
    expect(el).not.toBeNull()
    return el!
  })

  await waitFor(async () => {
    if (!hasSelectionInside(editor)) {
      await user.tripleClick(canvas.getByText(textPattern))
    }
    expect(hasSelectionInside(editor)).toBe(true)
  })
  return editor
}
