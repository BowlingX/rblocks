import { expect, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { adminStoryDecorators } from '#app/admin/__fixtures__/admin-story-providers.jsx'
import {
  ADMIN_SESSION,
  loginOptionsHandler,
  sessionHandler,
} from '#app/auth/__fixtures__/auth-story-mocks.jsx'

import { SecondFactorSetupScreen } from './second-factor-setup-screen.js'

/** Shown instead of the workspace while enforcement waits for a factor. */
const meta = preview.meta({
  title: 'App/Layouts/SecondFactorSetupScreen',
  component: SecondFactorSetupScreen,
  parameters: { layout: 'fullscreen' },
  decorators: adminStoryDecorators,
})

export const Default = meta.story({
  beforeEach({ msw }) {
    msw.use(sessionHandler(ADMIN_SESSION), loginOptionsHandler())
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', { name: 'Add a passkey' }),
    ).toBeInTheDocument()
    await expect(
      canvas.getByRole('button', { name: 'Set up an authenticator app' }),
    ).toBeInTheDocument()
  },
})

/** Without passkeys the authenticator app is the only way in. */
export const PasskeysOff = meta.story({
  beforeEach({ msw }) {
    msw.use(
      sessionHandler(ADMIN_SESSION),
      loginOptionsHandler({ passkeySignInEnabled: false }),
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByRole('button', {
        name: 'Set up an authenticator app',
      }),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: 'Add a passkey' }),
      ).toBeNull(),
    )
  },
})
