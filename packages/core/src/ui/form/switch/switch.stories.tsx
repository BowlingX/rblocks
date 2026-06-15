import { useState } from 'react'

import preview from '#.storybook/preview'
import { Field } from '#ui/form/field'

import { Switch } from './switch.js'

/**
 * A toggle switch component for boolean inputs.
 */
const meta = preview.meta({
  title: 'UI/Form/Switch',
  component: Switch,
})

/**
 * Basic switch nested within `Field`.
 */
export const Simple = meta.story({
  render: (args) => (
    <Field label="Simple switch">
      <Switch {...args} />
    </Field>
  ),
  args: {
    defaultChecked: false,
  },
})

/**
 * Switch with a label
 */
export const WithLabel = meta.story({
  args: {
    label: 'Enable notifications',
    defaultChecked: false,
  },
})

/**
 * Switch in checked state
 */
export const Checked = meta.story({
  args: {
    label: 'Feature enabled',
    defaultChecked: true,
  },
})

/**
 * Disabled switch
 */
export const Disabled = meta.story({
  args: {
    label: 'Cannot be changed',
    disabled: true,
    defaultChecked: false,
  },
})

/**
 * Disabled and checked switch
 */
export const DisabledChecked = meta.story({
  args: {
    label: 'Always on',
    disabled: true,
    defaultChecked: true,
  },
})

/**
 * Readonly switch — visible but not interactive
 */
export const Readonly = meta.story({
  args: {
    label: 'Read-only off',
    readOnly: true,
    defaultChecked: false,
  },
})

/**
 * Readonly and checked switch
 */
export const ReadonlyChecked = meta.story({
  args: {
    label: 'Read-only on',
    readOnly: true,
    defaultChecked: true,
  },
})

/**
 * Controlled switch with external state
 */
export const Controlled = meta.story({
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
})

/**
 * Multiple switches in a group
 */
export const SwitchGroup = meta.story({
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
})
