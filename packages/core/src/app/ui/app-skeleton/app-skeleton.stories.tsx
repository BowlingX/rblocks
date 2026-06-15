import preview from '#.storybook/preview'

import { AppSkeleton } from './app-skeleton.js'

const meta = preview.meta({
  title: 'App/AppSkeleton',
  component: AppSkeleton,
  parameters: {
    layout: 'fullscreen',
  },
})

export const Default = meta.story({})
