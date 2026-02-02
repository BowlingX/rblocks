import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { FloatingBottomBar } from './floating-bottom-bar';

/**
 * FloatingBottomBar component for zoom, theme toggle, and AI controls.
 */
const meta: Meta<typeof FloatingBottomBar> = {
  title: 'UI/Layout/FloatingBottomBar',
  component: FloatingBottomBar,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;

type Story = StoryObj<typeof FloatingBottomBar>;

/**
 * Default bottom bar
 */
export const Default: Story = {
  args: {
    zoom: 100,
    theme: 'light',
    onThemeChange: fn(),
    onAIClick: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '200px' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Bottom bar in dark mode
 */
export const DarkMode: Story = {
  args: {
    zoom: 100,
    theme: 'dark',
    onThemeChange: fn(),
    onAIClick: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '200px' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Bottom bar with AI active
 */
export const AIActive: Story = {
  args: {
    zoom: 100,
    theme: 'light',
    aiActive: true,
    onThemeChange: fn(),
    onAIClick: fn(),
  },
  decorators: [
    (Story) => (
      <div style={{ height: '200px' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Interactive example
 */
export const Interactive: Story = {
  render: () => {
    const [zoom, setZoom] = useState(100);
    const [theme, setTheme] = useState<'light' | 'dark'>('light');
    const [aiActive, setAiActive] = useState(false);

    return (
      <div style={{ height: '200px' }}>
        <div
          style={{
            position: 'fixed',
            top: '1rem',
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            gap: '0.5rem',
            fontSize: '0.75rem',
          }}
        >
          <button
            type="button"
            onClick={() => setZoom(Math.max(25, zoom - 25))}
          >
            Zoom -
          </button>
          <button
            type="button"
            onClick={() => setZoom(Math.min(200, zoom + 25))}
          >
            Zoom +
          </button>
        </div>
        <FloatingBottomBar
          zoom={zoom}
          onZoomChange={setZoom}
          theme={theme}
          onThemeChange={setTheme}
          aiActive={aiActive}
          onAIClick={() => setAiActive(!aiActive)}
        />
      </div>
    );
  },
};
