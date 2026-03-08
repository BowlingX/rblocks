import type { Decorator, Preview } from '@storybook/react-vite'
import { ThemeProvider } from '#ui/theme'
import './styles.css'

function getSystemTheme(): 'light' | 'dark' {
    return window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'
}

const withThemeProvider: Decorator = (Story, context) => {
  const theme = context.globals.theme || getSystemTheme()
  return (
    <ThemeProvider theme={theme as 'light' | 'dark'}>
      <Story />
    </ThemeProvider>
  )
}

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Global theme for components',
      toolbar: {
        title: 'Theme (system)',
        icon: 'paintbrush',
        items: ['light', 'dark'],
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

    a11y: {
      test: 'todo',
    },
  },
}

export const decorators = [withThemeProvider]

export const tags = ['autodocs']

export default preview
