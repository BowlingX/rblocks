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
import {
  adminStoryDecorators,
  rowActionsButton,
} from './__fixtures__/admin-story-providers.jsx'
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

async function openAdministration(canvasElement: HTMLElement) {
  const body = within(canvasElement.ownerDocument.body)
  const dialog = await body.findByRole('dialog', { name: 'Administration' })
  return { body, dialog: within(dialog) }
}

async function openActivity(
  canvasElement: HTMLElement,
  rowText: string,
  tab?: string,
) {
  const { body, dialog } = await openAdministration(canvasElement)
  if (tab) await userEvent.click(dialog.getByRole('tab', { name: tab }))
  const cell = await dialog.findByText(rowText)
  await userEvent.click(rowActionsButton(cell.closest('tr')!))
  await userEvent.click(await body.findByRole('menuitem', { name: 'Activity' }))
  return dialog
}

export const Default = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const { dialog } = await openAdministration(canvasElement)
    await dialog.findByText('grace@example.com')

    await userEvent.click(
      dialog.getByRole('tab', { name: 'Identity providers' }),
    )
    await dialog.findByText('Google')

    await userEvent.click(dialog.getByRole('tab', { name: 'OAuth clients' }))
    await dialog.findByText('Deploy hook')

    await userEvent.click(dialog.getByRole('tab', { name: 'Login settings' }))
    await expect(
      await dialog.findByRole('switch', {
        name: 'Allow email and password sign-in',
      }),
    ).toBeChecked()
  },
})

/** A machine client's "Activity" opens the audit timeline filtered to it. */
export const ClientActivity = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const dialog = await openActivity(
      canvasElement,
      'Deploy hook',
      'OAuth clients',
    )

    await expect(
      dialog.getByRole('tab', { name: 'Audit log' }),
    ).toHaveAttribute('aria-selected', 'true')
    await expect(
      await dialog.findByRole('combobox', { name: 'Filter by actor' }),
    ).toHaveValue('Deploy hook')
    await dialog.findByText('banner.png')
    await expect(dialog.queryByText('hero.png')).toBeNull()
  },
})

/** A user's "Activity" opens the audit timeline filtered to them. */
export const UserActivity = meta.story({
  render: () => <DialogHost />,
  play: async ({ canvasElement }) => {
    const dialog = await openActivity(canvasElement, 'grace@example.com')

    await expect(
      await dialog.findByRole('combobox', { name: 'Filter by actor' }),
    ).toHaveValue('Grace Editor')
    await dialog.findByText('Autumn campaign')
    await expect(dialog.queryByText('banner.png')).toBeNull()
  },
})
