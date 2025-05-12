import type { Meta, StoryObj } from '@storybook/react'
import ExampleSelect from '@/lib/components/ui/select/select'

const meta: Meta<typeof ExampleSelect> = {
  title: 'Components/ui/Select',
  component: ExampleSelect,
  parameters: {
    layout: 'centered',
  },
}

export default meta

type Story = StoryObj<typeof ExampleSelect>

// Define the story
export const Default: Story = {
  render: () => <ExampleSelect />,
}
