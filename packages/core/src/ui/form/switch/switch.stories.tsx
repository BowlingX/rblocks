import { useState } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { Field } from '#ui/form/field'

import { Switch } from './switch.js'

/**
 * A toggle switch component for boolean inputs.
 */
const meta: Meta<typeof Switch> = {
  title: 'UI/Form/Switch',
  component: Switch,
}

export default meta

type Story = StoryObj<typeof Switch>

/**
 * Basic switch nested within `Field`.
 */
export const Simple: Story = {
  render: (args) => (
    <Field label="Simple switch">
      <Switch {...args} />
    </Field>
  ),
  args: {
    defaultChecked: false,
  },
}

/**
 * Switch with a label
 */
export const WithLabel: Story = {
  args: {
    label: 'Enable notifications',
    defaultChecked: false,
  },
}

/**
 * Switch in checked state
 */
export const Checked: Story = {
  args: {
    label: 'Feature enabled',
    defaultChecked: true,
  },
}

/**
 * Disabled switch
 */
export const Disabled: Story = {
  args: {
    label: 'Cannot be changed',
    disabled: true,
    defaultChecked: false,
  },
}

/**
 * Disabled and checked switch
 */
export const DisabledChecked: Story = {
  args: {
    label: 'Always on',
    disabled: true,
    defaultChecked: true,
  },
}

/**
 * Readonly switch — visible but not interactive
 */
export const Readonly: Story = {
  args: {
    label: 'Read-only off',
    readOnly: true,
    defaultChecked: false,
  },
}

/**
 * Readonly and checked switch
 */
export const ReadonlyChecked: Story = {
  args: {
    label: 'Read-only on',
    readOnly: true,
    defaultChecked: true,
  },
}

/**
 * Controlled switch with external state
 */
export const Controlled: Story = {
  render: function Render() {
    const [checked, setChecked] = useState(false)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <Switch
          label="Dark mode"
          checked={checked}
          onCheckedChange={setChecked}
        />
        <p
          style={{
            fontSize: '0.75rem',
            color: 'var(--blocks-muted-foreground)',
          }}
        >
          Status: {checked ? 'On' : 'Off'}
        </p>
      </div>
    )
  },
}

/**
 * Multiple switches in a group
 */
export const SwitchGroup: Story = {
  render: () => {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <Switch label="Email notifications" defaultChecked />
        <Switch label="Push notifications" defaultChecked={false} />
        <Switch label="SMS notifications" disabled />
        <Switch label="Marketing emails" defaultChecked={false} />
      </div>
    )
  },
}
