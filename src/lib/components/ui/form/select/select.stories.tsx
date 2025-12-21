import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import Select from '@/lib/components/ui/form/select/select'

/**
 * A select component, intended for simple values
 */
const meta: Meta<typeof Select> = {
  title: 'UI/Form/Select',
  component: Select,
}

export default meta

type Story = StoryObj<typeof Select>

const defaultOptions = [
  { label: 'Red', value: 'red' },
  { label: 'Blue', value: 'blue' },
  { label: 'Green', value: 'green' },
  { label: 'Yellow', value: 'yellow' },
  { label: 'Purple', value: 'purple' },
  { label: 'Orange', value: 'orange' },
  { label: 'Pink', value: 'pink' },
]

/**
 * Most basic Example
 */
export const Simple: Story = {
  args: {
    placeholder: 'Pick a color...',
    options: defaultOptions,
  },
}

/**
 * If you include a `null` value within `options`, it will be used to render the default within the list.
 */
export const WithNullValue: Story = {
  args: {
    options: [{ label: 'Please select...', value: null }, ...defaultOptions],
  },
}

/**
 * Default selected value (uncontrolled)
 */
export const WithDefaultValue: Story = {
  args: {
    defaultValue: 'blue',
    options: defaultOptions,
  },
}

export const Multiple: Story = {
  args: {
    multiple: true,
    placeholder: 'Please choose...',
    options: defaultOptions,
  },
}
