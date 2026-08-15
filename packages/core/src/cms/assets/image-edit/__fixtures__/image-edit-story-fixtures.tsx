import { expect, waitFor, within } from 'storybook/test'

export const ASSET_ID = '019f9fff-3882-703d-9ffe-f91cf3decf2a'

/** Waits for the lazily loaded editor inside the dialog, and returns its body. */
export async function awaitImageEditDialog(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  await waitFor(
    () =>
      expect(
        body.getByRole('button', { name: /rotate right/iu }),
      ).toBeInTheDocument(),
    { timeout: 10000 },
  )
  return body
}
