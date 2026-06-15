import { MemoryRouter } from 'react-router'

import preview from '#.storybook/preview'

import { EmailChangedScreen } from './email-changed-screen.js'

/**
 * Landing screen for better-auth's email-change redirects. The first
 * confirmation step (approval via the current inbox) lands here without an
 * error; completed verifications skip the screen — the redirect gate fires a
 * toast instead. Failures arrive with an `error` code.
 */
const meta = preview.meta({
  title: 'Auth/EmailChangedScreen',
  component: EmailChangedScreen,
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
})

/**
 * First step confirmed — the verification mail to the new address is on its
 * way.
 */
export const Confirmed = meta.story({})

/**
 * Invalid or expired link.
 */
export const InvalidLink = meta.story({
  args: {
    error: 'INVALID_TOKEN',
  },
})
