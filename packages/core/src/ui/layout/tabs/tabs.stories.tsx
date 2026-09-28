import { useState } from 'react'

import {
  File,
  FileText,
  LayoutTemplate,
  ListTree,
  Settings,
  Shapes,
  User,
} from 'lucide-react'
import { expect, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { Text } from '#ui/text'

import { Tabs } from './index.js'

/**
 * Tabs component for organizing content into switchable panels.
 * Uses compound component pattern: Tabs.Root + Tabs.Item
 */
const meta = preview.meta({
  title: 'UI/Layout/Tabs',
  component: Tabs.Root,
  parameters: {
    layout: 'centered',
  },
})

/**
 * Default tabs example
 */
export const Default = meta.story({
  render: () => (
    <div style={{ width: '400px' }}>
      <Tabs.Root>
        <Tabs.Item value="content" label="Content">
          <Text variant="heading3">Content Tab</Text>
          <Text>This is the content panel. Edit your document here.</Text>
        </Tabs.Item>
        <Tabs.Item value="settings" label="Settings">
          <Text variant="heading3">Settings Tab</Text>
          <Text>Configure your document settings here.</Text>
        </Tabs.Item>
        <Tabs.Item value="history" label="History">
          <Text variant="heading3">History Tab</Text>
          <Text>View revision history and restore previous versions.</Text>
        </Tabs.Item>
      </Tabs.Root>
    </div>
  ),
})

/**
 * Tabs with icons
 */
export const WithIcons = meta.story({
  render: () => (
    <div style={{ width: '400px' }}>
      <Tabs.Root>
        <Tabs.Item value="files" label="Files" icon={<File />}>
          <Text>File browser content</Text>
        </Tabs.Item>
        <Tabs.Item value="user" label="Profile" icon={<User />}>
          <Text>User profile content</Text>
        </Tabs.Item>
        <Tabs.Item value="settings" label="Settings" icon={<Settings />}>
          <Text>Settings content</Text>
        </Tabs.Item>
      </Tabs.Root>
    </div>
  ),
})

/**
 * Tabs with disabled item
 */
export const WithDisabled = meta.story({
  render: () => (
    <div style={{ width: '400px' }}>
      <Tabs.Root>
        <Tabs.Item value="active" label="Active">
          <Text>This tab is active</Text>
        </Tabs.Item>
        <Tabs.Item value="disabled" label="Disabled" disabled>
          <Text>This content is not accessible</Text>
        </Tabs.Item>
        <Tabs.Item value="another" label="Another">
          <Text>Another active tab</Text>
        </Tabs.Item>
      </Tabs.Root>
    </div>
  ),
})

/**
 * Vertical tabs with icon + label, suitable for sidebars wider than ~200px.
 */
export const VerticalWithLabels = meta.story({
  render: () => (
    <div style={{ width: '320px', height: '260px' }}>
      <Tabs.Root orientation="vertical">
        <Tabs.Item value="tree" label="Tree" icon={<ListTree />}>
          <Text>Hierarchical layer tree.</Text>
        </Tabs.Item>
        <Tabs.Item value="pages" label="Pages" icon={<FileText />}>
          <Text>Page navigation.</Text>
        </Tabs.Item>
        <Tabs.Item value="symbols" label="Symbols" icon={<Shapes />}>
          <Text>Reusable symbol library.</Text>
        </Tabs.Item>
        <Tabs.Item
          value="templates"
          label="Templates"
          icon={<LayoutTemplate />}
        >
          <Text>Page templates.</Text>
        </Tabs.Item>
      </Tabs.Root>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const pages = canvas.getByRole('tab', { name: 'Pages' })
    await userEvent.hover(pages)
    await body.findByText('Pages', {}, { timeout: 3000 })
    await userEvent.click(pages)
    await expect(pages).toHaveAttribute('aria-selected', 'true')
  },
})

/**
 * Vertical icon-only strip, suitable for narrow sidebars. The label is the
 * tab's accessible name and shows as a tooltip; clicking still switches tabs.
 */
export const VerticalIconOnly = meta.story({
  render: () => (
    <div style={{ width: '260px', height: '260px' }}>
      <Tabs.Root orientation="vertical" iconOnly>
        <Tabs.Item value="tree" label="Tree" icon={<ListTree />}>
          <Text>Hierarchical layer tree.</Text>
        </Tabs.Item>
        <Tabs.Item value="pages" label="Pages" icon={<FileText />}>
          <Text>Page navigation.</Text>
        </Tabs.Item>
        <Tabs.Item value="symbols" label="Symbols" icon={<Shapes />}>
          <Text>Reusable symbol library.</Text>
        </Tabs.Item>
        <Tabs.Item
          value="templates"
          label="Templates"
          icon={<LayoutTemplate />}
        >
          <Text>Page templates.</Text>
        </Tabs.Item>
      </Tabs.Root>
    </div>
  ),
})

/**
 * Controlled tabs with external state
 */
export const Controlled = meta.story({
  render: function ControlledStory() {
    const [value, setValue] = useState('first')

    return (
      <div style={{ width: '400px' }}>
        <div style={{ marginBottom: '1rem' }}>
          <Text variant="secondary" size="sm" render={<span />}>
            Current tab: <strong>{value}</strong>
          </Text>
        </div>
        <Tabs.Root value={value} onValueChange={setValue}>
          <Tabs.Item value="first" label="First">
            <Text>First content</Text>
          </Tabs.Item>
          <Tabs.Item value="second" label="Second">
            <Text>Second content</Text>
          </Tabs.Item>
          <Tabs.Item value="third" label="Third">
            <Text>Third content</Text>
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
    )
  },
})
