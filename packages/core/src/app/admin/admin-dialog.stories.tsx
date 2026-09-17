import { useState } from 'react'

import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
// Warm up lazy chunks
// oxlint-disable-next-line import/no-unassigned-import
import '#app/admin/admin-dialog-content.jsx'
import {
  ADMIN_SESSION,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import { Button } from '#ui/button'

import { adminHandlers } from './__fixtures__/admin-story-mocks.js'
import { adminStoryDecorators } from './__fixtures__/admin-story-providers.jsx'
import { AdminDialog } from './admin-dialog.js'

function DialogHost() {
  const [open, setOpen] = useState(true)
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open administration</Button>
      <AdminDialog open={open} onOpenChange={setOpen} />
    </>
  )
}

/**
 * The administration dialog over mocked data: users, identity providers,
 * OAuth clients and login settings as vertical tabs.
 */
const meta = preview.meta({
  title: 'App/Admin/AdminDialog',
  component: AdminDialog,
  beforeEach({ msw }) {
    msw.use(sessionHandler(ADMIN_SESSION), ...adminHandlers())
  },
  decorators: adminStoryDecorators,
})

export const Default = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body)
    const dialog = await body.findByRole('dialog', { name: 'Administration' })
    await within(dialog).findByText('grace@example.com')

    await userEvent.click(
      within(dialog).getByRole('tab', { name: 'Identity providers' }),
    )
    await within(dialog).findByText('Google')

    await userEvent.click(
      within(dialog).getByRole('tab', { name: 'OAuth clients' }),
    )
    await within(dialog).findByText('Deploy hook')

    await userEvent.click(
      within(dialog).getByRole('tab', { name: 'Login settings' }),
    )
    await expect(
      await within(dialog).findByRole('switch', {
        name: 'Allow email and password sign-in',
      }),
    ).toBeChecked()
  },
})
