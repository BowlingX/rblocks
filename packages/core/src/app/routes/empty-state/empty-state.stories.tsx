import preview from '#.storybook/preview'

import { EmptyState } from './empty-state.js'

const meta = preview.meta({
  title: 'App/EmptyState',
  component: EmptyState,
  parameters: {
    layout: 'fullscreen',
  },
})

export const Default = meta.story({})
