import { HttpResponse } from 'msw/http'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import {
  adminStoryDecorators,
  rowActionsButton,
} from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  confirmReauthPassword,
  listSessionsHandler,
  reauthenticateHandler,
  revokeOtherSessionsHandler,
  revokeSessionHandler,
  serveAccountSetup,
  STORY_SESSIONS,
  withReauthDialog,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import { SESSION_NOT_FRESH } from '#app/auth/reauth/with-fresh-session.js'

import { SessionsSection } from './sessions-section.js'

const revokedTokens = fn()
const otherSessionsRevoked = fn()

/** `list-sessions` refuses as not fresh until the story re-authenticates. */
function staleUntilReauth() {
  let fresh = false
  return [
    listSessionsHandler(() =>
      fresh
        ? HttpResponse.json(STORY_SESSIONS)
        : HttpResponse.json(
            { code: SESSION_NOT_FRESH, message: 'Session is not fresh' },
            { status: 403 },
          ),
    ),
    reauthenticateHandler(() => {
      fresh = true
      return HttpResponse.json({ status: true })
    }),
  ]
}

const meta = preview.meta({
  title: 'App/Settings/Sessions',
  component: SessionsSection,
  decorators: [
    (Story) => (
      <div style={{ width: '28rem' }}>
        <Story />
      </div>
    ),
    withReauthDialog,
    ...adminStoryDecorators,
  ],
  beforeEach: [
    serveAccountSetup(
      { password: true },
      listSessionsHandler(() => HttpResponse.json(STORY_SESSIONS)),
      revokeSessionHandler(async ({ request }) => {
        const { token } = (await request.json()) as { token: string }
        revokedTokens(token)
        return HttpResponse.json({ status: true })
      }),
      revokeOtherSessionsHandler(() => {
        otherSessionsRevoked()
        return HttpResponse.json({ status: true })
      }),
    ),
    () => {
      revokedTokens.mockClear()
      otherSessionsRevoked.mockClear()
    },
  ],
})

async function confirmSignOut() {
  const dialog = await within(document.body).findByRole('alertdialog')
  await userEvent.click(
    within(dialog).getByRole('button', { name: 'Sign out' }),
  )
}

async function findSessionRow(
  canvas: ReturnType<typeof within>,
  device: string,
) {
  return (await canvas.findByText(device)).closest('tr')!
}

/** The current device comes first and cannot be signed out from here. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const current = await findSessionRow(canvas, 'Chrome on macOS')
    expect(within(current).getByText('This device')).toBeVisible()
    expect(
      within(current).queryByRole('button', { name: 'Actions' }),
    ).not.toBeInTheDocument()
    expect(canvas.getAllByRole('button', { name: 'Actions' })).toHaveLength(2)
    expect(canvas.getByText('3 sessions')).toBeVisible()
  },
})

/** Signing out one session from its row menu revokes it by its token. */
export const SignOutSession = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      rowActionsButton(await findSessionRow(canvas, 'Safari on iOS')),
    )
    await userEvent.click(
      await within(document.body).findByRole('menuitem', { name: 'Sign out' }),
    )
    await confirmSignOut()
    await waitFor(() => {
      expect(revokedTokens).toHaveBeenCalledWith('phone-token')
    })
  },
})

/** The footer signs out every session except this device. */
export const SignOutOthers = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await canvas.findByText('Safari on iOS')
    await userEvent.click(
      canvas.getByRole('button', { name: 'Sign out all other sessions' }),
    )
    await confirmSignOut()
    await waitFor(() => {
      expect(otherSessionsRevoked).toHaveBeenCalledOnce()
    })
  },
})

/** A session older than the fresh age asks for confirmation before listing. */
export const ConfirmToView = meta.story({
  beforeEach: (context) =>
    serveAccountSetup({ password: true }, ...staleUntilReauth())(context),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Confirm it’s you' }),
    )
    await confirmReauthPassword()
    expect(await canvas.findByText('Safari on iOS')).toBeVisible()
  },
})
