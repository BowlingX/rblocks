import { delay } from 'es-toolkit'
import { expect, userEvent, waitFor, within } from 'storybook/test'

/** Picks up the row holding `text` with the keyboard; `move` steps it by rows, `drop` puts it down. */
export async function startKeyboardDrag(
  canvas: ReturnType<typeof within>,
  text: string,
) {
  const row = canvas.getByText(text).closest('tr') as HTMLElement
  within(row).getByRole('button', { name: 'Drag to reorder' }).focus()
  await userEvent.keyboard('[Space]')
  await waitFor(() => expect(row).toHaveAttribute('data-dragging'))
  return {
    async move(steps: number) {
      const key = steps < 0 ? '[ArrowUp]' : '[ArrowDown]'
      for (let step = 0; step < Math.abs(steps); step++) {
        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
        await userEvent.keyboard(key)
        // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
        await delay(60)
      }
    },
    drop: () => userEvent.keyboard('[Space]'),
  }
}

export async function keyboardDragRow(
  canvas: ReturnType<typeof within>,
  text: string,
  steps: number,
) {
  const drag = await startKeyboardDrag(canvas, text)
  await drag.move(steps)
  await drag.drop()
}
