import type { Meta, StoryObj } from '@storybook/react-vite'

import { LoginForm } from './login-form.js'

const meta: Meta<typeof LoginForm> = {
  title: 'Auth/LoginForm',
  component: LoginForm,
  parameters: {
    layout: 'centered',
  },
  argTypes: {},
}

export default meta

type Story = StoryObj<typeof LoginForm>

/**
 * Default button with secondary variant
 */
export const Default: Story = {
  args: {},
}
