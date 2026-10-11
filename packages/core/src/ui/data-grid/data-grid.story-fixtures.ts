import { delay } from 'es-toolkit'
import { expect, userEvent, waitFor, within } from 'storybook/test'

/** Drags the row holding `text` by its handle with the keyboard: Space, `steps` arrow presses, Space. */
export async function keyboardDragRow(
  canvas: ReturnType<typeof within>,
  text: string,
  steps: number,
) {
  const row = canvas.getByText(text).closest('tr') as HTMLElement
  within(row).getByRole('button', { name: 'Drag to reorder' }).focus()
  await userEvent.keyboard('[Space]')
  await waitFor(() => expect(row).toHaveAttribute('data-dragging'))
  const key = steps < 0 ? '[ArrowUp]' : '[ArrowDown]'
  for (let step = 0; step < Math.abs(steps); step++) {
    // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
    await userEvent.keyboard(key)
    // oxlint-disable-next-line no-await-in-loop, react-doctor/async-await-in-loop
    await delay(60)
  }
  await userEvent.keyboard('[Space]')
}
