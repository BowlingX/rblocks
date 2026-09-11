import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { SAMPLE_PUBLIC_PROVIDERS } from '../__fixtures__/auth-story-mocks.jsx'
import { withAuthCardWidth } from '../auth-card.story-fixtures.js'
import { ProviderSignInButtons } from './provider-sign-in-buttons.js'

const onSignIn = fn()

const meta = preview.meta({
  title: 'Auth/ProviderSignInButtons',
  component: ProviderSignInButtons,
  parameters: { layout: 'centered' },
  decorators: [withAuthCardWidth],
  args: {
    onSignIn,
    providers: SAMPLE_PUBLIC_PROVIDERS,
  },
  beforeEach: () => {
    onSignIn.mockClear()
  },
})

/** Each button hands its provider id to the callback. */
export const Default = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await userEvent.click(
      canvas.getByRole('button', { name: 'Continue with Okta' }),
    )
    await expect(onSignIn).toHaveBeenCalledWith('okta')
  },
})

/** Disabled while a sign-in is already in flight. */
export const Disabled = meta.story({
  args: { disabled: true },
})
