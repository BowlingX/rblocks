import { defineMain } from '@storybook/react-vite/node'

import { storybookViteFinal } from '../../../vite-config.blocks.js'

export default defineMain({
  stories: ['../src/**/*.stories.@(ts|tsx)'],
  staticDirs: ['../public'],
  addons: [
    '@storybook/addon-vitest',
    '@storybook/addon-docs',
    '@storybook/addon-a11y',
    'msw-storybook-addon',
  ],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  viteFinal: storybookViteFinal,
})
