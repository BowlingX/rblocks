import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Collapsible } from './collapsible';

/**
 * A collapsible component with a trigger that expands/collapses content.
 * Based on Base UI Collapsible, styled to match the design system.
 */
const meta: Meta<typeof Collapsible> = {
  title: 'UI/Collapsible',
  component: Collapsible,
};

export default meta;

type Story = StoryObj<typeof Collapsible>;

/**
 * Basic collapsible, closed by default
 */
export const Default: Story = {
  args: {
    title: 'Click to expand',
    children: (
      <p style={{ margin: 0 }}>
        This is the collapsible content. It can contain any React nodes.
      </p>
    ),
  },
};

/**
 * Collapsible that starts open
 */
export const DefaultOpen: Story = {
  args: {
    title: 'Settings',
    defaultOpen: true,
    children: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <p style={{ margin: 0 }}>Theme: Dark</p>
        <p style={{ margin: 0 }}>Language: English</p>
        <p style={{ margin: 0 }}>Notifications: Enabled</p>
      </div>
    ),
  },
};

/**
 * With suffix content (e.g., badge or icon)
 */
export const WithSuffix: Story = {
  args: {
    title: 'Notifications',
    defaultOpen: true,
    suffix: (
      <span
        style={{
          fontSize: '0.625rem',
          padding: '0.125rem 0.375rem',
          borderRadius: '9999px',
          backgroundColor: 'var(--blocks-color-accent)',
          color: 'white',
        }}
      >
        3
      </span>
    ),
    children: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        <p style={{ margin: 0 }}>New message from Alice</p>
        <p style={{ margin: 0 }}>Your report is ready</p>
        <p style={{ margin: 0 }}>Weekly summary available</p>
      </div>
    ),
  },
};

/**
 * Disabled state
 */
export const Disabled: Story = {
  args: {
    title: 'Advanced Options',
    disabled: true,
    children: <p style={{ margin: 0 }}>This content is not accessible.</p>,
  },
};

/**
 * Long title with truncation
 */
export const LongTitle: Story = {
  args: {
    title:
      'This is a very long title that should be truncated when it exceeds the available space',
    defaultOpen: true,
    children: <p style={{ margin: 0 }}>Content with a long title above.</p>,
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: '300px' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Multiple collapsibles stacked
 */
export const Stacked: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <Collapsible title="General" defaultOpen>
        <p style={{ margin: 0 }}>General settings and preferences.</p>
      </Collapsible>
      <Collapsible title="Appearance">
        <p style={{ margin: 0 }}>Theme, colors, and layout options.</p>
      </Collapsible>
      <Collapsible title="Privacy">
        <p style={{ margin: 0 }}>Data and privacy settings.</p>
      </Collapsible>
    </div>
  ),
};
