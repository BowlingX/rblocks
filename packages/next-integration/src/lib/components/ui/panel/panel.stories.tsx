import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import Collapsible from '../collapsible';
import Panel from './panel';

/**
 * A non-collapsible panel with header and content sections.
 * Styled to match Collapsible for visual consistency.
 */
const meta: Meta<typeof Panel> = {
  title: 'UI/Panel',
  component: Panel,
};

export default meta;

type Story = StoryObj<typeof Panel>;

/**
 * Basic panel with title and content
 */
export const Default: Story = {
  args: {
    title: 'Properties',
    children: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <p style={{ margin: 0 }}>Name: John Doe</p>
        <p style={{ margin: 0 }}>Email: john@example.com</p>
      </div>
    ),
  },
};

/**
 * With suffix content (e.g., action button or badge)
 */
export const WithSuffix: Story = {
  args: {
    title: 'User Info',
    suffix: (
      <button
        type="button"
        style={{
          fontSize: '0.625rem',
          padding: '0.125rem 0.5rem',
          border: '1px solid var(--blocks-color-gray-300)',
          borderRadius: 'var(--blocks-radius-sm)',
          background: 'transparent',
          cursor: 'pointer',
        }}
      >
        Edit
      </button>
    ),
    children: (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
        <p style={{ margin: 0 }}>Status: Active</p>
        <p style={{ margin: 0 }}>Role: Administrator</p>
      </div>
    ),
  },
};

/**
 * Long title with truncation
 */
export const LongTitle: Story = {
  args: {
    title:
      'This is a very long panel title that should truncate when space is limited',
    children: <p style={{ margin: 0 }}>Content inside the panel.</p>,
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
 * Panels and Collapsibles together for visual alignment
 */
export const WithCollapsible: Story = {
  render: () => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <Panel title="Basic Properties">
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
          >
            <p style={{ margin: 0 }}>Name: Component</p>
            <p style={{ margin: 0 }}>Type: Button</p>
          </div>
        </Panel>
        <Collapsible title="Advanced Settings" defaultOpen>
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
          >
            <p style={{ margin: 0 }}>Variant: Primary</p>
            <p style={{ margin: 0 }}>Size: Medium</p>
          </div>
        </Collapsible>
        <Collapsible title="Layout Options">
          <div
            style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}
          >
            <p style={{ margin: 0 }}>Width: Auto</p>
            <p style={{ margin: 0 }}>Margin: 0</p>
          </div>
        </Collapsible>
      </div>
    );
  },
};

/**
 * Multiple panels stacked
 */
export const Stacked: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <Panel title="Section A">
        <p style={{ margin: 0 }}>Content for section A.</p>
      </Panel>
      <Panel title="Section B">
        <p style={{ margin: 0 }}>Content for section B.</p>
      </Panel>
      <Panel title="Section C">
        <p style={{ margin: 0 }}>Content for section C.</p>
      </Panel>
    </div>
  ),
};
