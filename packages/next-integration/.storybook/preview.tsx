import type { Decorator, Preview } from '@storybook/nextjs-vite';
import { ThemeProvider } from '@/lib/components/ui/theme';
/* Just some generic reset's */

import './styles.css';

const withThemeProvider: Decorator = (Story, context) => {
  const theme = context.globals.theme || 'dark';
  return (
    <ThemeProvider theme={theme as 'light' | 'dark'}>
      <Story />
    </ThemeProvider>
  );
};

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
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: 'todo',
    },
  },
};

export const decorators = [withThemeProvider];

export const tags = ['autodocs'];

export default preview;
