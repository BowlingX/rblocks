import type { StorybookConfig } from '@storybook/react-vite'

const config: StorybookConfig = {
  stories: ['../src/**/*.mdx', '../src/**/*.stories.@(js|jsx|mjs|ts|tsx)'],
  addons: [
    '@github-ui/storybook-addon-performance-panel',
    '@chromatic-com/storybook',
    '@storybook/addon-vitest',
    '@storybook/addon-docs',
    '@storybook/addon-a11y',
    'storybook-addon-rtl',
  ],
  framework: {
    name: '@storybook/react-vite',
    options: {},
  },
}
export default config
