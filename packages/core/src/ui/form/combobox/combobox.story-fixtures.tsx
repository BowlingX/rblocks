import { userEvent, within } from 'storybook/test'

export async function typeQuery(canvasElement: HTMLElement, query: string) {
  const input = within(canvasElement).getByRole('combobox')
  await userEvent.click(input)
  await userEvent.type(input, query)
  return { input, body: within(canvasElement.ownerDocument.body) }
}
