import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { SessionExpiredDialog } from './session-expired-dialog.js'

const meta = preview.meta({
  title: 'App/SessionExpiredDialog',
  component: SessionExpiredDialog,
  parameters: {
    layout: 'fullscreen',
  },
})

/**
 * Blocking session-expired notice. Escape and outside clicks do not dismiss
 * it — reloading the application is the only way out.
 */
export const Expired = meta.story({
  args: {
    open: true,
    onReload: fn(),
  },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole('dialog')
    await expect(dialog).toHaveAccessibleDescription(
      'Your session has expired or was signed out on the server.',
    )

    await userEvent.keyboard('{Escape}')
    await expect(dialog).toBeVisible()

    const reload = within(dialog).getByRole('button', {
      name: /reload application/iu,
    })
    await userEvent.click(reload)
    await waitFor(() => expect(args.onReload).toHaveBeenCalledTimes(1))
  },
})
