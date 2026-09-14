import { expect, waitFor } from 'storybook/test'

/** The first nested frame's document under `root`, once it shows `text`. */
export async function frameDocument(root: HTMLElement, text: string) {
  await waitFor(() =>
    expect(
      root.querySelector('iframe')?.contentDocument?.body.textContent,
    ).toContain(text),
  )
  return root.querySelector('iframe')!.contentDocument!
}
