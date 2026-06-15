import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Hand,
  LayoutGrid,
  List,
  MousePointer,
} from 'lucide-react'
import { fn } from 'storybook/test'

import preview from '#.storybook/preview'

import { ToggleGroup } from './index.js'

/**
 * A group of toggle buttons with shared state.
 */
const meta = preview.meta({
  title: 'UI/ToggleGroup',
  component: ToggleGroup.Root,
  parameters: {
    layout: 'centered',
  },
  args: {
    onValueChange: fn(),
  },
})

/**
 * Single selection toggle group (default)
 */
export const Default = meta.story({
  render: (args) => (
    <ToggleGroup.Root {...args} defaultValue={['left']}>
      <ToggleGroup.Item
        value="left"
        icon={<AlignLeft />}
        aria-label="Align left"
      />
      <ToggleGroup.Item
        value="center"
        icon={<AlignCenter />}
        aria-label="Align center"
      />
      <ToggleGroup.Item
        value="right"
        icon={<AlignRight />}
        aria-label="Align right"
      />
    </ToggleGroup.Root>
  ),
})

/**
 * Tool selection (pointer vs hand)
 */
export const ToolSelection = meta.story({
  render: (args) => (
    <ToggleGroup.Root {...args} defaultValue={['pointer']}>
      <ToggleGroup.Item
        value="pointer"
        icon={<MousePointer />}
        aria-label="Select tool"
      />
      <ToggleGroup.Item value="hand" icon={<Hand />} aria-label="Hand tool" />
    </ToggleGroup.Root>
  ),
})

/**
 * View mode selection
 */
export const ViewMode = meta.story({
  render: (args) => (
    <ToggleGroup.Root {...args} defaultValue={['list']}>
      <ToggleGroup.Item value="list" icon={<List />} aria-label="List view" />
      <ToggleGroup.Item
        value="grid"
        icon={<LayoutGrid />}
        aria-label="Grid view"
      />
    </ToggleGroup.Root>
  ),
})

/**
 * Multiple selection enabled
 */
export const MultipleSelection = meta.story({
  render: (args) => (
    <ToggleGroup.Root {...args} multiple defaultValue={['left']}>
      <ToggleGroup.Item
        value="left"
        icon={<AlignLeft />}
        aria-label="Align left"
      />
      <ToggleGroup.Item
        value="center"
        icon={<AlignCenter />}
        aria-label="Align center"
      />
      <ToggleGroup.Item
        value="right"
        icon={<AlignRight />}
        aria-label="Align right"
      />
    </ToggleGroup.Root>
  ),
})

/**
 * Disabled toggle group
 */
export const Disabled = meta.story({
  render: (args) => (
    <ToggleGroup.Root {...args} disabled defaultValue={['left']}>
      <ToggleGroup.Item
        value="left"
        icon={<AlignLeft />}
        aria-label="Align left"
      />
      <ToggleGroup.Item
        value="center"
        icon={<AlignCenter />}
        aria-label="Align center"
      />
      <ToggleGroup.Item
        value="right"
        icon={<AlignRight />}
        aria-label="Align right"
      />
    </ToggleGroup.Root>
  ),
})
