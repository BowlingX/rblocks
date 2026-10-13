import preview from '#.storybook/preview'
import { Button } from '#ui/button'
import { Field } from '#ui/form/field'
import { Switch } from '#ui/form/switch'

import { Panel, type PanelProps } from './index.js'

/**
 * A compound component for displaying content in a panel with optional header, body, and footer.
 * Supports both static and collapsible variants.
 */
const meta = preview.meta({
  title: 'UI/Panel',
  component: Panel.Root,
})

function TitledPanel({
  title,
  children,
  ...props
}: PanelProps & { title: string }) {
  return (
    <Panel.Root {...props}>
      <Panel.Header title={title} />
      <Panel.Body>{children}</Panel.Body>
    </Panel.Root>
  )
}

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
    <TitledPanel title="Parent Panel">
      <TitledPanel title="Nested Panel 1" collapsible defaultOpen>
        <Switch label="Enable feature" />
      </TitledPanel>
      <TitledPanel title="Nested Panel 2" collapsible defaultOpen>
        <Field label="Setting" />
      </TitledPanel>
      <TitledPanel title="Nested Panel 3 (Collapsed)" collapsible>
        <Field label="Hidden setting" />
      </TitledPanel>
    </TitledPanel>
  ),
})

/**
 * Deep nesting with 3 levels
 */
export const DeepNesting = meta.story({
  render: () => (
    <TitledPanel title="Level 1">
      <TitledPanel title="Level 2" collapsible defaultOpen>
        <TitledPanel title="Level 3" collapsible defaultOpen>
          <Switch label="Deeply nested option" />
        </TitledPanel>
      </TitledPanel>
    </TitledPanel>
  ),
})

/**
 * Long title with truncation
 */
export const LongTitle = meta.story({
  render: () => (
    <div style={{ maxWidth: '300px' }}>
      <TitledPanel title="This is a very long panel title that should truncate when space is limited">
        <Field label="Content" />
      </TitledPanel>
    </div>
  ),
})

/**
 * Multiple panels stacked vertically
 */
export const Stacked = meta.story({
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
      <TitledPanel title="Section A">
        <Field label="Field A" />
      </TitledPanel>
      <TitledPanel title="Section B (Collapsible)" collapsible defaultOpen>
        <Field label="Field B" />
      </TitledPanel>
      <TitledPanel title="Section C">
        <Field label="Field C" />
      </TitledPanel>
    </div>
  ),
})

/**
 * Disabled collapsible panel
 */
export const Disabled = meta.story({
  render: () => (
    <TitledPanel title="Disabled Panel" collapsible disabled defaultOpen>
      <Switch label="This panel cannot be collapsed" disabled />
    </TitledPanel>
  ),
})
