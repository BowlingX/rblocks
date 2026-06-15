import preview from '#.storybook/preview'
import { Button } from '#ui/button'
import { Field } from '#ui/form/field'
import { Switch } from '#ui/form/switch'

import { Panel } from './index.js'

/**
 * A compound component for displaying content in a panel with optional header, body, and footer.
 * Supports both static and collapsible variants.
 */
const meta = preview.meta({
  title: 'UI/Panel',
  component: Panel.Root,
})

/**
 * Basic static panel with header and body
 */
export const Default = meta.story({
  render: () => (
    <Panel.Root>
      <Panel.Header title="Properties" />
      <Panel.Body gap="sm">
        <Field label="Name" />
        <Field label="Email" />
      </Panel.Body>
    </Panel.Root>
  ),
})

/**
 * Panel with suffix content in header (e.g., action button)
 */
export const WithSuffix = meta.story({
  render: () => (
    <Panel.Root>
      <Panel.Header
        title="User Info"
        suffix={<Button size="sm">Edit</Button>}
      />
      <Panel.Body gap="sm">
        <Field label="Status" />
        <Field label="Role" />
      </Panel.Body>
    </Panel.Root>
  ),
})

/**
 * Collapsible panel with expand/collapse functionality
 */
export const Collapsible = meta.story({
  render: () => (
    <Panel.Root collapsible defaultOpen>
      <Panel.Header title="Advanced Settings" />
      <Panel.Body gap="sm">
        <Switch label="Enable notifications" />
        <Switch label="Auto-save" />
      </Panel.Body>
    </Panel.Root>
  ),
})

/**
 * Collapsible panel with suffix in header
 */
export const CollapsibleWithSuffix = meta.story({
  render: () => (
    <Panel.Root collapsible defaultOpen>
      <Panel.Header
        title="Settings"
        suffix={<Button size="sm">Reset</Button>}
      />
      <Panel.Body gap="sm">
        <Switch label="Option A" />
        <Switch label="Option B" />
      </Panel.Body>
    </Panel.Root>
  ),
})

/**
 * Panel with footer containing action buttons
 */
export const WithFooter = meta.story({
  render: () => (
    <Panel.Root>
      <Panel.Header title="Edit Form" />
      <Panel.Body gap="sm">
        <Field label="Name" />
        <Field label="Email" />
      </Panel.Body>
      <Panel.Footer>
        <Button variant="ghost">Cancel</Button>
        <Button variant="primary">Save</Button>
      </Panel.Footer>
    </Panel.Root>
  ),
})

/**
 * Nested panels - child panels automatically have no side margin and rounded borders
 */
export const Nested = meta.story({
  render: () => (
    <Panel.Root>
      <Panel.Header title="Parent Panel" />
      <Panel.Body>
        <Panel.Root collapsible defaultOpen>
          <Panel.Header title="Nested Panel 1" />
          <Panel.Body>
            <Switch label="Enable feature" />
          </Panel.Body>
        </Panel.Root>
        <Panel.Root collapsible defaultOpen>
          <Panel.Header title="Nested Panel 2" />
          <Panel.Body>
            <Field label="Setting" />
          </Panel.Body>
        </Panel.Root>
        <Panel.Root collapsible>
          <Panel.Header title="Nested Panel 3 (Collapsed)" />
          <Panel.Body>
            <Field label="Hidden setting" />
          </Panel.Body>
        </Panel.Root>
      </Panel.Body>
    </Panel.Root>
  ),
})

/**
 * Deep nesting with 3 levels
 */
export const DeepNesting = meta.story({
  render: () => (
    <Panel.Root>
      <Panel.Header title="Level 1" />
      <Panel.Body>
        <Panel.Root collapsible defaultOpen>
          <Panel.Header title="Level 2" />
          <Panel.Body>
            <Panel.Root collapsible defaultOpen>
              <Panel.Header title="Level 3" />
              <Panel.Body>
                <Switch label="Deeply nested option" />
              </Panel.Body>
            </Panel.Root>
          </Panel.Body>
        </Panel.Root>
      </Panel.Body>
    </Panel.Root>
  ),
})

/**
 * Long title with truncation
 */
export const LongTitle = meta.story({
  render: () => (
    <div style={{ maxWidth: '300px' }}>
      <Panel.Root>
        <Panel.Header title="This is a very long panel title that should truncate when space is limited" />
        <Panel.Body>
          <Field label="Content" />
        </Panel.Body>
      </Panel.Root>
    </div>
  ),
})

/**
 * Multiple panels stacked vertically
 */
export const Stacked = meta.story({
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <Panel.Root>
        <Panel.Header title="Section A" />
        <Panel.Body>
          <Field label="Field A" />
        </Panel.Body>
      </Panel.Root>
      <Panel.Root collapsible defaultOpen>
        <Panel.Header title="Section B (Collapsible)" />
        <Panel.Body>
          <Field label="Field B" />
        </Panel.Body>
      </Panel.Root>
      <Panel.Root>
        <Panel.Header title="Section C" />
        <Panel.Body>
          <Field label="Field C" />
        </Panel.Body>
      </Panel.Root>
    </div>
  ),
})

/**
 * Disabled collapsible panel
 */
export const Disabled = meta.story({
  render: () => (
    <Panel.Root collapsible disabled defaultOpen>
      <Panel.Header title="Disabled Panel" />
      <Panel.Body>
        <Switch label="This panel cannot be collapsed" disabled />
      </Panel.Body>
    </Panel.Root>
  ),
})
