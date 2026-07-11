import { expect, userEvent, waitFor } from 'storybook/test'

/**
 * Clicks the editor's first empty paragraph, placing a collapsed caret on an
 * empty line — the canonical setup for play-mode tests of the floating menu.
 * TipTap renders a trailing `<br>` inside empty paragraphs, so lines are
 * matched on `textContent`, not `:empty`. Returns the contenteditable.
 */
export async function clickEmptyEditorLine(
  canvasElement: HTMLElement,
): Promise<HTMLElement> {
  const user = userEvent.setup()
  const editor = await waitFor(() => {
    const el = canvasElement.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )
    if (!el) throw new Error('editor not mounted')
    return el
  })

  const empty = [...editor.querySelectorAll<HTMLElement>('p')].find(
    (p) => p.textContent === '',
  )
  await expect(empty).toBeDefined()
  await user.click(empty!)
  return editor
}
