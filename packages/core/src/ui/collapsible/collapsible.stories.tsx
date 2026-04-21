import type { Meta, StoryObj } from '@storybook/react-vite'

import { Text } from '#ui/text'

import { Collapsible } from './collapsible.js'

/**
 * A collapsible component with a trigger that expands/collapses content.
 * Based on Base UI Collapsible, styled to match the design system.
 */
const meta: Meta<typeof Collapsible> = {
  title: 'UI/Collapsible',
  component: Collapsible,
}

export default meta

type Story = StoryObj<typeof Collapsible>

/**
 * Basic collapsible, closed by default
 */
export const Default: Story = {
  args: {
    title: 'Click to expand',
    children: (
      <Text>
        This is the collapsible content. It can contain any React nodes.
      </Text>
    ),
  },
}

/**
 * Collapsible that starts open
 */
export const DefaultOpen: Story = {
  args: {
    title: 'Settings',
    defaultOpen: true,
    children: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <Text>Theme: Dark</Text>
        <Text>Language: English</Text>
        <Text>Notifications: Enabled</Text>
      </div>
    ),
  },
}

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
          backgroundColor: 'var(--blocks-primary)',
          color: 'white',
        }}
      >
        3
      </span>
    ),
    children: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        <Text>New message from Alice</Text>
        <Text>Your report is ready</Text>
        <Text>Weekly summary available</Text>
      </div>
    ),
  },
}

/**
 * Disabled state
 */
export const Disabled: Story = {
  args: {
    title: 'Advanced Options',
    disabled: true,
    children: <Text>This content is not accessible.</Text>,
  },
}

/**
 * Long title with truncation
 */
export const LongTitle: Story = {
  args: {
    title:
      'This is a very long title that should be truncated when it exceeds the available space',
    defaultOpen: true,
    children: <Text>Content with a long title above.</Text>,
  },
  decorators: [
    (Story) => (
      <div style={{ maxWidth: '300px' }}>
        <Story />
      </div>
    ),
  ],
}

/**
 * Multiple collapsibles stacked
 */
export const Stacked: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <Collapsible title="General" defaultOpen>
        <Text>General settings and preferences.</Text>
      </Collapsible>
      <Collapsible title="Appearance">
        <Text>Theme, colors, and layout options.</Text>
      </Collapsible>
      <Collapsible title="Privacy">
        <Text>Data and privacy settings.</Text>
      </Collapsible>
    </div>
  ),
}
