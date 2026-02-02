import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '../button';
import { Field } from '../form/field';
import { Switch } from '../form/switch';
import { Panel } from './panel';

/**
 * A compound component for displaying content in a panel with optional header, body, and footer.
 * Supports both static and collapsible variants.
 *
 * ## Usage
 *
 * ```tsx
 * // Static panel
 * <Panel>
 *   <Panel.Header title="Properties" />
 *   <Panel.Body>Content here</Panel.Body>
 * </Panel>
 *
 * // Collapsible panel
 * <Panel collapsible defaultOpen>
 *   <Panel.Header title="Settings" />
 *   <Panel.Body>Collapsible content</Panel.Body>
 * </Panel>
 * ```
 */
const meta: Meta<typeof Panel> = {
  title: 'UI/Panel',
  component: Panel,
};

export default meta;

type Story = StoryObj<typeof Panel>;

/**
 * Basic static panel with header and body
 */
export const Default: Story = {
  render: () => (
    <Panel>
      <Panel.Header title="Properties" />
      <Panel.Body>
        <Field label="Name" />
        <Field label="Email" />
      </Panel.Body>
    </Panel>
  ),
};

/**
 * Panel with suffix content in header (e.g., action button)
 */
export const WithSuffix: Story = {
  render: () => (
    <Panel>
      <Panel.Header
        title="User Info"
        suffix={<Button size="sm">Edit</Button>}
      />
      <Panel.Body>
        <Field label="Status" />
        <Field label="Role" />
      </Panel.Body>
    </Panel>
  ),
};

/**
 * Collapsible panel with expand/collapse functionality
 */
export const Collapsible: Story = {
  render: () => (
    <Panel collapsible defaultOpen>
      <Panel.Header title="Advanced Settings" />
      <Panel.Body>
        <Switch label="Enable notifications" />
        <Switch label="Auto-save" />
      </Panel.Body>
    </Panel>
  ),
};

/**
 * Collapsible panel with suffix in header
 */
export const CollapsibleWithSuffix: Story = {
  render: () => (
    <Panel collapsible defaultOpen>
      <Panel.Header
        title="Settings"
        suffix={<Button size="sm">Reset</Button>}
      />
      <Panel.Body>
        <Switch label="Option A" />
        <Switch label="Option B" />
      </Panel.Body>
    </Panel>
  ),
};

/**
 * Panel with footer containing action buttons
 */
export const WithFooter: Story = {
  render: () => (
    <Panel>
      <Panel.Header title="Edit Form" />
      <Panel.Body>
        <Field label="Name" />
        <Field label="Email" />
      </Panel.Body>
      <Panel.Footer>
        <Button variant="ghost">Cancel</Button>
        <Button variant="primary">Save</Button>
      </Panel.Footer>
    </Panel>
  ),
};

/**
 * Nested panels - child panels automatically have no side margin and rounded borders
 */
export const Nested: Story = {
  render: () => (
    <Panel>
      <Panel.Header title="Parent Panel" />
      <Panel.Body>
        <Panel collapsible defaultOpen>
          <Panel.Header title="Nested Panel 1" />
          <Panel.Body>
            <Switch label="Enable feature" />
          </Panel.Body>
        </Panel>
        <Panel collapsible defaultOpen>
          <Panel.Header title="Nested Panel 2" />
          <Panel.Body>
            <Field label="Setting" />
          </Panel.Body>
        </Panel>
        <Panel collapsible>
          <Panel.Header title="Nested Panel 3 (Collapsed)" />
          <Panel.Body>
            <Field label="Hidden setting" />
          </Panel.Body>
        </Panel>
      </Panel.Body>
    </Panel>
  ),
};

/**
 * Deep nesting with 3 levels
 */
export const DeepNesting: Story = {
  render: () => (
    <Panel>
      <Panel.Header title="Level 1" />
      <Panel.Body>
        <Panel collapsible defaultOpen>
          <Panel.Header title="Level 2" />
          <Panel.Body>
            <Panel collapsible defaultOpen>
              <Panel.Header title="Level 3" />
              <Panel.Body>
                <Switch label="Deeply nested option" />
              </Panel.Body>
            </Panel>
          </Panel.Body>
        </Panel>
      </Panel.Body>
    </Panel>
  ),
};

/**
 * Long title with truncation
 */
export const LongTitle: Story = {
  render: () => (
    <div style={{ maxWidth: '300px' }}>
      <Panel>
        <Panel.Header title="This is a very long panel title that should truncate when space is limited" />
        <Panel.Body>
          <Field label="Content" />
        </Panel.Body>
      </Panel>
    </div>
  ),
};

/**
 * Multiple panels stacked vertically
 */
export const Stacked: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <Panel>
        <Panel.Header title="Section A" />
        <Panel.Body>
          <Field label="Field A" />
        </Panel.Body>
      </Panel>
      <Panel collapsible defaultOpen>
        <Panel.Header title="Section B (Collapsible)" />
        <Panel.Body>
          <Field label="Field B" />
        </Panel.Body>
      </Panel>
      <Panel>
        <Panel.Header title="Section C" />
        <Panel.Body>
          <Field label="Field C" />
        </Panel.Body>
      </Panel>
    </div>
  ),
};

/**
 * Disabled collapsible panel
 */
export const Disabled: Story = {
  render: () => (
    <Panel collapsible disabled defaultOpen>
      <Panel.Header title="Disabled Panel" />
      <Panel.Body>
        <Switch label="This panel cannot be collapsed" disabled />
      </Panel.Body>
    </Panel>
  ),
};
