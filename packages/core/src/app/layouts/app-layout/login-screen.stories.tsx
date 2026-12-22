import { HttpResponse } from 'msw/http'
import { MemoryRouter } from 'react-router'
import { expect, screen, userEvent, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  loginOptionsHandler,
  passwordSignInHandler,
  requestHold,
  withinButtons,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'

import { LoginScreen } from './login-screen.js'

const loginOptions = requestHold()

/** Shown instead of the workspace without a session. */
const meta = preview.meta({
  title: 'App/Layouts/LoginScreen',
  component: LoginScreen,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
    ...adminStoryDecorators,
  ],
})

/** A skeleton holds the card until the sign-in methods arrive. */
export const Loading = meta.story({
  beforeEach: [
    loginOptions.hold,
    ({ msw }) => {
      msw.use(
        loginOptionsHandler({ passkeySignInEnabled: false }, loginOptions.wait),
      )
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await expect(
      await canvas.findByRole('status', { name: 'Loading form' }),
    ).toBeVisible()

    loginOptions.release()
    await expect(await canvas.findButton('Login')).toBeVisible()
    await waitFor(() =>
      expect(canvas.queryByRole('status', { name: 'Loading form' })).toBeNull(),
    )
  },
})

/** A correct password is not enough while the site requires a second factor and a passkey is the only one enrolled. */
export const PasskeyRequired = meta.story({
  beforeEach: ({ msw }) => {
    msw.use(
      loginOptionsHandler({ passkeySignInEnabled: true }),
      passwordSignInHandler(() =>
        HttpResponse.json({ code: 'PASSKEY_REQUIRED' }, { status: 403 }),
      ),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = withinButtons(canvasElement)
    await userEvent.type(
      await canvas.findByLabelText(/E-Mail-Address/u),
      'ada@example.com',
    )
    await userEvent.type(canvas.getByLabelText(/^Password/u), 'secret-1234')
    await userEvent.click(canvas.getByRole('button', { name: 'Login' }))

    await waitFor(() =>
      expect(screen.getByText(/Sign in with your passkey/u)).toBeVisible(),
    )
  },
})
