import preview from '#.storybook/preview'

import { RefreshButton } from './refresh-button.js'

/**
 * A refresh icon button that spins while loading.
 * Shows an accent dot indicator when data is stale.
 */
const meta = preview.meta({
  title: 'UI/RefreshButton',
  component: RefreshButton,
  parameters: { layout: 'centered' },
  argTypes: {
    loading: { control: 'boolean' },
    stale: { control: 'boolean' },
    size: { control: 'select', options: ['sm', 'md'] },
  },
})

/** Idle state */
export const Default = meta.story({
  args: { loading: false, stale: false },
})

/** Loading — the icon spins continuously */
export const Loading = meta.story({
  args: { loading: true },
})

/** Stale — accent dot with tooltip */
export const Stale = meta.story({
  args: { stale: true },
})
