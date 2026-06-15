import { useState } from 'react'

import preview from '#.storybook/preview'
import { Field } from '#ui/form/field'

import { Checkbox } from './checkbox.js'

/**
 * A checkbox component for boolean inputs, with support for an indeterminate
 * (mixed) state.
 */
const meta = preview.meta({
  title: 'UI/Form/Checkbox',
  component: Checkbox,
  parameters: {
    a11y: { test: 'error' },
  },
})

/**
 * Basic checkbox nested within `Field`.
 */
export const Simple = meta.story({
  render: (args) => (
    <Field label="Simple checkbox">
      <Checkbox {...args} />
    </Field>
  ),
  args: {
    defaultChecked: false,
  },
})

/**
 * Checkbox with a label
 */
export const WithLabel = meta.story({
  args: {
    label: 'Accept terms and conditions',
    defaultChecked: false,
  },
})

/**
 * Checkbox in checked state
 */
export const Checked = meta.story({
  args: {
    label: 'Subscribed',
    defaultChecked: true,
  },
})

/**
 * Indeterminate (mixed) checkbox — neither ticked nor unticked. Useful for a
 * parent controlling a partially-selected group of children.
 */
export const Indeterminate = meta.story({
  args: {
    label: 'Select all',
    indeterminate: true,
  },
})

/**
 * Disabled checkbox
 */
export const Disabled = meta.story({
  args: {
    label: 'Cannot be changed',
    disabled: true,
    defaultChecked: false,
  },
})

/**
 * Disabled and checked checkbox
 */
export const DisabledChecked = meta.story({
  args: {
    label: 'Always on',
    disabled: true,
    defaultChecked: true,
  },
})

/**
 * Readonly checkbox — visible but not interactive
 */
export const Readonly = meta.story({
  args: {
    label: 'Read-only',
    readOnly: true,
    defaultChecked: true,
  },
})

/**
 * Small and medium size variants
 */
export const Sizes = meta.story({
  render: () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
      <Checkbox label="Small" size="sm" defaultChecked />
      <Checkbox label="Medium" size="md" defaultChecked />
    </div>
  ),
})

/**
 * Controlled checkbox with external state
 */
export const Controlled = meta.story({
  render: function Render() {
    const [checked, setChecked] = useState(false)
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <Checkbox
          label="Enable feature"
          checked={checked}
          onCheckedChange={setChecked}
        />
        <p
          style={{
            fontSize: '0.75rem',
            color: 'var(--blocks-muted-foreground)',
          }}
        >
          Status: {checked ? 'Checked' : 'Unchecked'}
        </p>
      </div>
    )
  },
})

const groupItems = [
  { id: 'a', label: 'Item A' },
  { id: 'b', label: 'Item B' },
  { id: 'c', label: 'Item C' },
]

/**
 * A parent checkbox driving an indeterminate state from its children.
 */
export const ParentChild = meta.story({
  render: function Render() {
    const [checked, setChecked] = useState<Record<string, boolean>>({ a: true })
    const allChecked = groupItems.every((item) => checked[item.id])
    const someChecked = groupItems.some((item) => checked[item.id])

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        <Checkbox
          label="Select all"
          checked={allChecked}
          indeterminate={someChecked && !allChecked}
          onCheckedChange={(next) =>
            setChecked(
              Object.fromEntries(groupItems.map((item) => [item.id, next])),
            )
          }
        />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '0.5rem',
            paddingInlineStart: '1.5rem',
          }}
        >
          {groupItems.map((item) => (
            <Checkbox
              key={item.id}
              label={item.label}
              checked={Boolean(checked[item.id])}
              onCheckedChange={(next) =>
                setChecked((prev) => ({ ...prev, [item.id]: next }))
              }
            />
          ))}
        </div>
      </div>
    )
  },
})
