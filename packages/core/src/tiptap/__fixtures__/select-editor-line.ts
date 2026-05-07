import { expect, userEvent, within } from 'storybook/test'

/**
 * Locates the editor's contenteditable inside `canvasElement`, finds the
 * line containing `textPattern`, and triple-clicks it to select that
 * line — the canonical setup for play-mode tests of the bubble-menu /
 * toolbar widgets.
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
  const editor = canvasElement.querySelector(
    '[contenteditable="true"]',
  ) as HTMLElement | null
  await expect(editor).not.toBeNull()

  const target = canvas.getByText(textPattern)
  await user.tripleClick(target)
  return editor!
}
