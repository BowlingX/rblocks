import { HttpResponse, http } from 'msw'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  ADMIN_SESSION,
  avatarUploadConfigHandler,
  confirmReauthPassword,
  continueReauthWith,
  listSessionsHandler,
  reauthenticateHandler,
  requestHold,
  serveAccountSetup,
  sessionHandler,
  ssoStartHandler,
  STORY_SESSIONS,
  withReauthDialog,
  withinButtons,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'
import { SESSION_NOT_FRESH } from '#app/auth/reauth/with-fresh-session.js'
import {
  REAUTH_POPUP_MESSAGE,
  type ReauthPopupMessage,
  readReauthCallback,
} from '#app/auth/sso/reauth-popup-contract.js'

import { SettingsDialogContent } from './settings-dialog-content.js'

const unlinkRequests = fn()

function staleSessionUnlinkHandler() {
  return http.post('*/api/auth/unlink-account', () => {
    unlinkRequests()
    return unlinkRequests.mock.calls.length === 1
      ? HttpResponse.json(
          { code: SESSION_NOT_FRESH, message: 'Session is not fresh' },
          { status: 403 },
        )
      : HttpResponse.json({ status: true })
  })
}

const popupPages: string[] = []

const avatarConfig = requestHold()
const answeredPaths = new Set<string>()

function providerPopupHandler() {
  return ssoStartHandler(async ({ request }) => {
    const { callbackURL } = (await request.json()) as { callbackURL: string }
    const message: ReauthPopupMessage = {
      type: REAUTH_POPUP_MESSAGE,
      ...readReauthCallback(new URL(callbackURL).search)!,
    }
    const page = `<script>opener.postMessage(${JSON.stringify(message)}, ${JSON.stringify(window.location.origin)});close()</script>`
    const url = URL.createObjectURL(new Blob([page], { type: 'text/html' }))
    popupPages.push(url)
    return HttpResponse.json({ url, redirect: true })
  })
}

async function disconnectGoogle(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const [google] = await canvas.findAllByRole('button', { name: 'Disconnect' })
  await userEvent.click(google!)
  const confirm = await within(document.body).findByRole('alertdialog')
  await userEvent.click(withinButtons(confirm).getButton('Disconnect'))
}

async function expectDisconnectRetried(reauth: HTMLElement) {
  await waitFor(() => expect(unlinkRequests).toHaveBeenCalledTimes(2))
  await waitFor(() => expect(reauth).not.toBeInTheDocument())
}

/**
 * The account settings over mocked data, grouped into tabs; the linked-accounts
 * block lists every enabled provider and password forms follow the login settings.
 */
const meta = preview.meta({
  title: 'App/Settings/SettingsDialogContent',
  component: SettingsDialogContent,
  parameters: { layout: 'padded' },
  decorators: [withReauthDialog, ...adminStoryDecorators],
})

/** Password sign-in on: the Account tab holds email, password and linked accounts. */
export const Default = meta.story({
  beforeEach: serveAccountSetup({ password: true }),
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await expect(await canvas.findButton('Disconnect')).toBeEnabled()
    await expect(canvas.getButton('Connect')).toBeInTheDocument()
    await expect(canvas.getButton('Change password')).toBeInTheDocument()
  },
})

/** A skeleton until every account request has answered. */
export const Loading = meta.story({
  beforeEach: [
    avatarConfig.hold,
    ({ msw }) => {
      answeredPaths.clear()
      const track = ({ request }: { request: Request }) => {
        answeredPaths.add(new URL(request.url).pathname)
      }
      msw.events.on('response:mocked', track)
      return () => msw.events.removeListener('response:mocked', track)
    },
    serveAccountSetup(
      { password: true, linked: [] },
      avatarUploadConfigHandler(avatarConfig.wait),
    ),
  ],
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await waitFor(() =>
      expect(Array.from(answeredPaths)).toEqual(
        expect.arrayContaining([
          '/api/auth/get-session',
          '/api/auth/list-accounts',
          '/api/auth/passkey/list-user-passkeys',
          '/api/graphql',
        ]),
      ),
    )
    await expect(
      canvas.getByRole('status', { name: 'Loading settings' }),
    ).toBeVisible()
    await expect(canvas.queryByRole('tablist')).toBeNull()

    avatarConfig.release()
    await canvas.findByRole('tablist')
    await expect(canvas.getButton('Upload picture')).toBeVisible()
    await expect(canvas.getButton('Go to Security')).toBeVisible()
  },
})

/** An account with no password is offered one instead of the change form. */
export const WithoutPassword = meta.story({
  beforeEach: serveAccountSetup(),
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await expect(await canvas.findButton('Set a password')).toBeInTheDocument()
    await expect(canvas.queryButton('Change password')).toBeNull()
  },
})

/** Password sign-in off: the forms give way to a note and the only provider is locked. */
export const PasswordSignInDisabled = meta.story({
  beforeEach: serveAccountSetup({ passwordSignInEnabled: false }),
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await expect(await canvas.findButton('Disconnect')).toBeDisabled()
    await expect(canvas.queryButton('Change password')).toBeNull()
    await expect(canvas.getByRole('status')).toHaveTextContent(
      'Password sign-in is switched off',
    )
  },
})

/** The Security tab holds passkeys and two-factor authentication. */
export const SecurityTab = meta.story({
  beforeEach: serveAccountSetup({ password: true }),
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await userEvent.click(await canvas.findByRole('tab', { name: 'Security' }))
    await expect(await canvas.findButton('Add passkey')).toBeInTheDocument()
    await expect(
      canvas.getByRole('heading', { name: 'Two-factor authentication' }),
    ).toBeInTheDocument()
  },
})

/** The site requires a factor, so the only one on the account cannot be removed. */
export const SecondFactorEnforced = meta.story({
  beforeEach: serveAccountSetup(
    { password: true },
    sessionHandler({
      ...ADMIN_SESSION,
      user: { ...ADMIN_SESSION.user, twoFactorEnabled: true },
      secondFactorEnforced: true,
    }),
  ),
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await userEvent.click(await canvas.findByRole('tab', { name: 'Security' }))
    await expect(
      await canvas.findByText(/your last one cannot be removed/u),
    ).toBeInTheDocument()
    await expect(canvas.getButton('Disable')).toBeDisabled()
  },
})

/** A passkey that is the account's only way to sign in cannot be removed. */
export const LastPasskey = meta.story({
  beforeEach: serveAccountSetup(
    { password: false, linked: [] },
    http.get('*/api/auth/passkey/list-user-passkeys', () =>
      HttpResponse.json([
        { id: 'pk-1', name: 'Laptop', createdAt: '2026-10-01T09:00:00Z' },
      ]),
    ),
  ),
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await userEvent.click(await canvas.findByRole('tab', { name: 'Security' }))
    await expect(
      await canvas.findButton('Remove passkey Laptop'),
    ).toBeDisabled()
  },
})

/** Nothing but a password guards the account, so the Security tab is offered. */
export const SecondFactorReminder = meta.story({
  beforeEach: serveAccountSetup({ password: true, linked: [] }),
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await userEvent.click(await canvas.findButton('Go to Security'))
    await expect(await canvas.findButton('Add passkey')).toBeInTheDocument()
  },
})

/** A stale session confirms through a linked provider in a pop-up, then retries the disconnect in place. */
export const DisconnectAfterProviderReauth = meta.story({
  beforeEach: [
    serveAccountSetup(
      { linked: ['google', 'okta'] },
      staleSessionUnlinkHandler(),
      providerPopupHandler(),
    ),
    () => {
      unlinkRequests.mockClear()
      return () => {
        for (const url of popupPages.splice(0)) URL.revokeObjectURL(url)
      }
    },
  ],
  play: async ({ canvasElement }) => {
    await disconnectGoogle(canvasElement)
    await expectDisconnectRetried(await continueReauthWith('Google'))
  },
})

/** A stale session confirms with the account password, then retries the disconnect. */
export const DisconnectAfterPasswordReauth = meta.story({
  beforeEach: [
    serveAccountSetup(
      { password: true },
      staleSessionUnlinkHandler(),
      reauthenticateHandler(() => HttpResponse.json({ status: true })),
    ),
    () => {
      unlinkRequests.mockClear()
    },
  ],
  play: async ({ canvasElement }) => {
    await disconnectGoogle(canvasElement)
    await expectDisconnectRetried(await confirmReauthPassword())
  },
})

/** A long session list fills the Sessions tab and scrolls inside its grid. */
export const ManySessions = meta.story({
  decorators: [
    (Story) => (
      <div style={{ height: '24rem' }}>
        <Story />
      </div>
    ),
  ],
  beforeEach: serveAccountSetup(
    { password: true },
    listSessionsHandler(() =>
      HttpResponse.json(
        Array.from({ length: 30 }, (_, index) => ({
          ...STORY_SESSIONS[1],
          id: `session-${index}`,
          token: `token-${index}`,
        })),
      ),
    ),
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(await canvas.findByRole('tab', { name: 'Sessions' }))
    const grid = await canvas.findByRole('table', { name: 'Active sessions' })
    await waitFor(() =>
      expect(within(grid).getAllByRole('row').length).toBeGreaterThan(5),
    )
    const scroller = grid.parentElement!
    const panel = canvas.getByRole('tabpanel')
    await expect(scroller.scrollHeight).toBeGreaterThan(scroller.clientHeight)
    await expect(panel.scrollHeight).toBe(panel.clientHeight)
  },
})
