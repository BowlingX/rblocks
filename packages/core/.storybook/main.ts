import { defineMain } from '@storybook/react-vite/node'
import remarkGfm from 'remark-gfm'

import { storybookViteFinal } from '../../../vite-config.blocks.js'

export default defineMain({
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: [
    '@github-ui/storybook-addon-performance-panel',
    '@chromatic-com/storybook',
    '@storybook/addon-vitest',
    {
      name: '@storybook/addon-docs',
      options: {
        mdxPluginOptions: { mdxCompileOptions: { remarkPlugins: [remarkGfm] } },
      },
    },
    '@storybook/addon-a11y',
    'storybook-addon-rtl',
    'msw-storybook-addon',
  ],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
  refs: (refs, { configType }) =>
    configType === 'PRODUCTION'
      ? {
          ...refs,
          mcp: { title: 'MCP', url: './mcp' },
          'native-bridge': { title: 'Native bridge', url: './native-bridge' },
        }
      : refs,
  viteFinal: storybookViteFinal,
})
