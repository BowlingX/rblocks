import type { Decorator, Preview } from '@storybook/react-vite'

import { ThemeProvider } from '#ui/theme'
import '#ui/theme/color-schemes/olive.css'
import '#ui/theme/color-schemes/mauve.css'

import './styles.css'

function getSystemTheme(): 'light' | 'dark' {
  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

const withThemeProvider: Decorator = (Story, context) => {
  const theme = context.globals['theme'] || getSystemTheme()
  const colorScheme = context.globals['colorScheme'] || 'default'
  const dir = context.globals['addonRtl'] || 'ltr'
  return (
    <ThemeProvider
      direction={dir}
      theme={theme as 'light' | 'dark'}
      colorScheme={colorScheme}
    >
      <Story />
    </ThemeProvider>
  )
}

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Global theme for components',
      defaultValue: 'system',
      toolbar: {
        title: 'Theme',
        icon: 'paintbrush',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
          { value: 'system', title: 'System (default)' },
        ],
        dynamicTitle: true,
      },
    },
    colorScheme: {
      description: 'Color scheme for components',
      defaultValue: 'default',
      toolbar: {
        title: 'Colors (default)',
        icon: 'category',
        items: [
          { value: 'default', title: 'Default' },
          { value: 'shadcn', title: 'shadcn' },
          { value: 'olive', title: 'Olive' },
          { value: 'mauve', title: 'Mauve' },
        ],
        dynamicTitle: true,
      },
    },
  },
  parameters: {
    layout: 'centered',
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
    backgrounds: { disable: true },
    a11y: {
      test: 'todo',
    },
  },
}

export const decorators = [withThemeProvider]

export const tags = ['autodocs']

export default preview
