import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { File06 } from '@untitledui/icons/File06';
import { Settings01 } from '@untitledui/icons/Settings01';
import { User01 } from '@untitledui/icons/User01';
import { useState } from 'react';
import Tabs from './tabs';

/**
 * Tabs component for organizing content into switchable panels.
 */
const meta: Meta<typeof Tabs> = {
  title: 'UI/Layout/Tabs',
  component: Tabs,
  parameters: {
    layout: 'centered',
  },
};

export default meta;

type Story = StoryObj<typeof Tabs>;

const defaultTabs = [
  {
    value: 'content',
    label: 'Content',
    content: (
      <div>
        <h3 style={{ marginBottom: '0.5rem', fontWeight: 500 }}>Content Tab</h3>
        <p>This is the content panel. Edit your document here.</p>
      </div>
    ),
  },
  {
    value: 'settings',
    label: 'Settings',
    content: (
      <div>
        <h3 style={{ marginBottom: '0.5rem', fontWeight: 500 }}>
          Settings Tab
        </h3>
        <p>Configure your document settings here.</p>
      </div>
    ),
  },
  {
    value: 'history',
    label: 'History',
    content: (
      <div>
        <h3 style={{ marginBottom: '0.5rem', fontWeight: 500 }}>History Tab</h3>
        <p>View revision history and restore previous versions.</p>
      </div>
    ),
  },
];

/**
 * Default tabs example
 */
export const Default: Story = {
  args: {
    tabs: defaultTabs,
  },
  decorators: [
    (Story) => (
      <div style={{ width: '400px' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Tabs with icons
 */
export const WithIcons: Story = {
  args: {
    tabs: [
      {
        value: 'files',
        label: 'Files',
        icon: <File06 />,
        content: <p>File browser content</p>,
      },
      {
        value: 'user',
        label: 'Profile',
        icon: <User01 />,
        content: <p>User profile content</p>,
      },
      {
        value: 'settings',
        label: 'Settings',
        icon: <Settings01 />,
        content: <p>Settings content</p>,
      },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ width: '400px' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Tabs with disabled item
 */
export const WithDisabled: Story = {
  args: {
    tabs: [
      {
        value: 'active',
        label: 'Active',
        content: <p>This tab is active</p>,
      },
      {
        value: 'disabled',
        label: 'Disabled',
        disabled: true,
        content: <p>This content is not accessible</p>,
      },
      {
        value: 'another',
        label: 'Another',
        content: <p>Another active tab</p>,
      },
    ],
  },
  decorators: [
    (Story) => (
      <div style={{ width: '400px' }}>
        <Story />
      </div>
    ),
  ],
};

/**
 * Controlled tabs with external state
 */
export const Controlled: Story = {
  render: () => {
    const [value, setValue] = useState('first');

    return (
      <div style={{ width: '400px' }}>
        <div style={{ marginBottom: '1rem' }}>
          <span style={{ fontSize: '0.875rem', color: 'gray' }}>
            Current tab: <strong>{value}</strong>
          </span>
        </div>
        <Tabs
          value={value}
          onValueChange={setValue}
          tabs={[
            { value: 'first', label: 'First', content: <p>First content</p> },
            {
              value: 'second',
              label: 'Second',
              content: <p>Second content</p>,
            },
            { value: 'third', label: 'Third', content: <p>Third content</p> },
          ]}
        />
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
