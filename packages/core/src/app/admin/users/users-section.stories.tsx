import { HttpResponse } from 'msw/http'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  ADMIN_SESSION,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import {
  mockBanUserMutationBlocks,
  mockDeleteUserMutationBlocks,
  mockInviteUserMutationBlocks,
  mockSetUserRoleMutationBlocks,
} from '#cms/static/__mocks__/msw.js'

import {
  SAMPLE_USERS,
  adminHandlers,
  storyUser,
} from '../__fixtures__/admin-story-mocks.js'
import {
  adminSectionDecorators,
  rowActionsButton,
} from '../__fixtures__/admin-story-providers.jsx'
import { UsersSection } from './users-section.js'

const listSpy = fn()
const inviteSpy = fn()
const roleSpy = fn()
const banSpy = fn()
const deleteSpy = fn()

const handlers = [
  sessionHandler(ADMIN_SESSION),
  ...adminHandlers({
    users: () => {
      listSpy()
      return SAMPLE_USERS
    },
  }),
  mockInviteUserMutationBlocks(({ variables }) => {
    inviteSpy(variables.input)
    return HttpResponse.json({
      data: {
        inviteUser: {
          __typename: 'InviteUserPayload' as const,
          user: storyUser({
            rowId: 'user-new',
            email: variables.input.email,
            name: variables.input.name ?? variables.input.email,
            role: variables.input.role ?? 'user',
            status: 'invited',
            hasPassword: false,
          }),
        },
      },
    })
  }),
  mockSetUserRoleMutationBlocks(({ variables }) => {
    roleSpy(variables)
    return HttpResponse.json({
      data: {
        setUserRole: {
          __typename: 'SetUserRolePayload' as const,
          result: storyUser({ rowId: variables.userId, role: variables.role }),
        },
      },
    })
  }),
  mockBanUserMutationBlocks(({ variables }) => {
    banSpy(variables)
    return HttpResponse.json({
      data: {
        banUser: {
          __typename: 'BanUserPayload' as const,
          result: storyUser({
            rowId: variables.userId,
            status: 'banned',
            banned: true,
            banReason: variables.reason ?? null,
          }),
        },
      },
    })
  }),
  mockDeleteUserMutationBlocks(({ variables }) => {
    deleteSpy(variables)
    return HttpResponse.json({
      data: {
        deleteUser: { __typename: 'DeleteUserPayload' as const, result: true },
      },
    })
  }),
]

const meta = preview.meta({
  title: 'App/Admin/UsersSection',
  component: UsersSection,
  parameters: { layout: 'fullscreen' },
  beforeEach({ msw }) {
    msw.use(...handlers)
    listSpy.mockClear()
    inviteSpy.mockClear()
    roleSpy.mockClear()
    banSpy.mockClear()
    deleteSpy.mockClear()
  },
  decorators: adminSectionDecorators,
})

async function openRowMenu(canvasElement: HTMLElement, email: string) {
  const canvas = within(canvasElement)
  const cell = await canvas.findByText(email)
  const row = cell.closest('tr')!
  const button = rowActionsButton(row)
  await userEvent.click(button)
  await waitFor(() => expect(button).toHaveAttribute('aria-expanded', 'true'))
  return within(canvasElement.ownerDocument.body)
}

/** Lists users with role, status and sign-in methods; the signed-in admin's own row has no actions. */
export const List = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('grace@example.com')
    await expect(canvas.getByText('Invited')).toBeInTheDocument()
    await expect(canvas.getByText('Banned')).toBeInTheDocument()
    const own = canvas.getByText('admin@example.com').closest('tr')!
    await expect(
      within(own).queryByRole('button', { name: 'Actions' }),
    ).toBeNull()
  },
})

/** Inviting sends email, name and role to the backend. */
export const InviteFlow = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    await canvas.findByText('grace@example.com')
    await userEvent.click(canvas.getByRole('button', { name: 'Invite user' }))
    const dialog = await body.findByRole('dialog', { name: 'Invite a user' })
    await userEvent.type(
      within(dialog).getByLabelText('Email address'),
      'new@example.com',
    )
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Send invitation' }),
    )
    await waitFor(() =>
      expect(inviteSpy).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'new@example.com', role: 'user' }),
      ),
    )
    await waitFor(() =>
      expect(body.queryByRole('form', { name: 'Invite a user' })).toBeNull(),
    )
  },
})

/** The row menu offers a ban with a reason for active users. */
export const BanFlow = meta.story({
  play: async ({ canvasElement }) => {
    const body = await openRowMenu(canvasElement, 'grace@example.com')
    await userEvent.click(await body.findByRole('menuitem', { name: 'Ban' }))
    const dialog = await body.findByRole('dialog', { name: 'Ban Grace Editor' })
    await userEvent.type(within(dialog).getByLabelText('Reason'), 'Spam')
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Ban user' }),
    )
    await waitFor(() =>
      expect(banSpy).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'user-grace', reason: 'Spam' }),
      ),
    )
    await waitFor(() =>
      expect(body.queryByRole('form', { name: 'Ban Grace Editor' })).toBeNull(),
    )
  },
})

/** Deleting asks for confirmation first. */
export const DeleteConfirm = meta.story({
  play: async ({ canvasElement }) => {
    const body = await openRowMenu(canvasElement, 'grace@example.com')
    await userEvent.click(await body.findByRole('menuitem', { name: 'Delete' }))
    const confirm = await body.findByRole('alertdialog', {
      name: 'Delete Grace Editor?',
    })
    await userEvent.click(
      within(confirm).getByRole('button', { name: 'Delete' }),
    )
    await waitFor(() =>
      expect(deleteSpy).toHaveBeenCalledWith({ userId: 'user-grace' }),
    )
    await waitFor(() => expect(body.queryByRole('alertdialog')).toBeNull())
  },
})

/** Pending invitations get resend and revoke instead of ban and delete. */
export const InvitedRowActions = meta.story({
  play: async ({ canvasElement }) => {
    const body = await openRowMenu(canvasElement, 'linus@example.com')
    await body.findByRole('menuitem', { name: 'Resend invitation' })
    await expect(body.queryByRole('menuitem', { name: 'Ban' })).toBeNull()
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(body.queryByRole('menu')).toBeNull())
  },
})
