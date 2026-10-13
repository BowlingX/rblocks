import preview from '#.storybook/preview'
import { Field } from '#ui/form/field'

import { controlledToggle, toggleStories } from '../toggle.story-fixtures.js'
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
export const Disabled = meta.story(toggleStories.disabled)

/**
 * Disabled and checked switch
 */
export const DisabledChecked = meta.story(toggleStories.disabledChecked)

/**
 * Readonly switch — visible but not interactive
 */
export const Readonly = meta.story(
  toggleStories.readOnly('Read-only off', false),
)

/**
 * Readonly and checked switch
 */
export const ReadonlyChecked = meta.story(
  toggleStories.readOnly('Read-only on', true),
)

/**
 * Controlled switch with external state
 */
export const Controlled = meta.story({
  render: controlledToggle(Switch, 'Dark mode', 'On', 'Off'),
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
