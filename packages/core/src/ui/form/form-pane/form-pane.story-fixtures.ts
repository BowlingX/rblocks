import { expect, waitFor } from 'storybook/test'

/** Asserts the footer holding `action` sits on the bottom edge of its dialog. */
export async function expectFooterPinned(action: HTMLElement) {
  const footer = action.parentElement!
  const dialog = footer.closest('[role="dialog"]')!
  await waitFor(() =>
    expect(
      dialog.getBoundingClientRect().bottom -
        footer.getBoundingClientRect().bottom,
    ).toBeLessThan(2),
  )
}
