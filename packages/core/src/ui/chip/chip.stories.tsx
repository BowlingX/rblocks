import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { Chip } from './chip'

/**
 * A small label component, often used to represent selected items in multi-select inputs.
 */
const meta: Meta<typeof Chip> = {
  title: 'UI/Chip',
  component: Chip,
  parameters: {
    a11y: { test: 'error' },
  },
}

export default meta

type Story = StoryObj<typeof Chip>

export const Default: Story = {
  args: {
    children: 'React',
  },
}

export const Removable: Story = {
  args: {
    children: 'React',
    onRemove: fn(),
  },
}

export const Disabled: Story = {
  args: {
    children: 'React',
    onRemove: fn(),
    disabled: true,
  },
  parameters: {
    a11y: { test: 'todo' },
  },
}

export const Multiple: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: '0.25rem', flexWrap: 'wrap' }}>
      <Chip onRemove={fn()}>React</Chip>
      <Chip onRemove={fn()}>Vue</Chip>
      <Chip onRemove={fn()}>Svelte</Chip>
    </div>
  ),
}
