import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { File06 } from '@untitledui/icons/File06';
import { Settings01 } from '@untitledui/icons/Settings01';
import { User01 } from '@untitledui/icons/User01';
import { useState } from 'react';
import { Tabs } from './tabs';

/**
 * Tabs component for organizing content into switchable panels.
 * Uses compound component pattern: Tabs.Root + Tabs.Item
 */
const meta: Meta<typeof Tabs.Root> = {
  title: 'UI/Layout/Tabs',
  component: Tabs.Root,
  parameters: {
    layout: 'centered',
  },
};

export default meta;

type Story = StoryObj<typeof Tabs.Root>;

/**
 * Default tabs example
 */
export const Default: Story = {
  render: () => (
    <div style={{ width: '400px' }}>
      <Tabs.Root>
        <Tabs.Item value="content" label="Content">
          <div>
            <h3 style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
              Content Tab
            </h3>
            <p>This is the content panel. Edit your document here.</p>
          </div>
        </Tabs.Item>
        <Tabs.Item value="settings" label="Settings">
          <div>
            <h3 style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
              Settings Tab
            </h3>
            <p>Configure your document settings here.</p>
          </div>
        </Tabs.Item>
        <Tabs.Item value="history" label="History">
          <div>
            <h3 style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
              History Tab
            </h3>
            <p>View revision history and restore previous versions.</p>
          </div>
        </Tabs.Item>
      </Tabs.Root>
    </div>
  ),
};

/**
 * Tabs with icons
 */
export const WithIcons: Story = {
  render: () => (
    <div style={{ width: '400px' }}>
      <Tabs.Root>
        <Tabs.Item value="files" label="Files" icon={<File06 />}>
          <p>File browser content</p>
        </Tabs.Item>
        <Tabs.Item value="user" label="Profile" icon={<User01 />}>
          <p>User profile content</p>
        </Tabs.Item>
        <Tabs.Item value="settings" label="Settings" icon={<Settings01 />}>
          <p>Settings content</p>
        </Tabs.Item>
      </Tabs.Root>
    </div>
  ),
};

/**
 * Tabs with disabled item
 */
export const WithDisabled: Story = {
  render: () => (
    <div style={{ width: '400px' }}>
      <Tabs.Root>
        <Tabs.Item value="active" label="Active">
          <p>This tab is active</p>
        </Tabs.Item>
        <Tabs.Item value="disabled" label="Disabled" disabled>
          <p>This content is not accessible</p>
        </Tabs.Item>
        <Tabs.Item value="another" label="Another">
          <p>Another active tab</p>
        </Tabs.Item>
      </Tabs.Root>
    </div>
  ),
};

/**
 * Controlled tabs with external state
 */
export const Controlled: Story = {
  render: function ControlledStory() {
    const [value, setValue] = useState('first');

    return (
      <div style={{ width: '400px' }}>
        <div style={{ marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.875rem', color: 'gray' }}>
            Current tab: <strong>{value}</strong>
          </span>
        </div>
        <Tabs.Root value={value} onValueChange={setValue}>
          <Tabs.Item value="first" label="First">
            <p>First content</p>
          </Tabs.Item>
          <Tabs.Item value="second" label="Second">
            <p>Second content</p>
          </Tabs.Item>
          <Tabs.Item value="third" label="Third">
            <p>Third content</p>
          </Tabs.Item>
        </Tabs.Root>
        <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem' }}>
          <button type="button" onClick={() => setValue('first')}>
            Go to First
          </button>
          <button type="button" onClick={() => setValue('third')}>
            Go to Third
          </button>
        </div>
      </div>
    );
  },
};
