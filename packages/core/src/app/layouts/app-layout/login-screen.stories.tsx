import { MemoryRouter } from 'react-router'
import { expect, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  loginOptionsHandler,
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
