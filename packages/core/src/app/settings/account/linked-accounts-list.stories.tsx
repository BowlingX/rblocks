import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { SAMPLE_PUBLIC_PROVIDERS } from '#app/auth/__fixtures__/auth-story-mocks.jsx'

import { LinkedAccountsList } from './linked-accounts-list.js'

const meta = preview.meta({
  title: 'App/Settings/LinkedAccountsList',
  component: LinkedAccountsList,
  parameters: { layout: 'padded' },
  args: {
    onConnect: fn(),
    onDisconnect: fn(),
    rows: SAMPLE_PUBLIC_PROVIDERS.map((provider, index) => ({
      ...provider,
      accountId: index === 0 ? 'acc-1' : null,
      canDisconnect: true,
    })),
  },
})

/** Connected providers offer disconnect, the others connect. */
export const Default = meta.story({
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement)
    await userEvent.click(canvas.getByRole('button', { name: 'Connect' }))
    await userEvent.click(canvas.getByRole('button', { name: 'Disconnect' }))
    await expect(args.onConnect).toHaveBeenCalledWith('okta')
    await expect(args.onDisconnect).toHaveBeenCalledWith(
      expect.objectContaining({ accountId: 'acc-1' }),
    )
  },
})

/** The only sign-in method cannot be removed. */
export const OnlySignInMethod = meta.story({
  args: {
    rows: [
      {
        ...SAMPLE_PUBLIC_PROVIDERS[0],
        accountId: 'acc-1',
        canDisconnect: false,
      },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(
      canvas.getByRole('button', { name: 'Disconnect' }),
    ).toBeDisabled()
  },
})
