import { useState } from 'react'

import type { Meta, StoryObj } from '@storybook/react-vite'

import { Field as BaseUiField } from '@base-ui/react/field'
import { LayoutGrid, List, Monitor, Moon, Sun, Table } from 'lucide-react'
import { expect, userEvent, waitFor, within } from 'storybook/test'

import { Field } from '#ui/form/field'

import { RadioSegmentButtons } from './radio-segment-buttons.js'

/**
 * A segmented radio button component with a sliding indicator.
 * Similar to iOS segmented controls or tab-style toggles.
 */
const meta: Meta<typeof RadioSegmentButtons> = {
  title: 'UI/Form/RadioSegmentButtons',
  component: RadioSegmentButtons,
}

export default meta

type Story = StoryObj<typeof RadioSegmentButtons>

const viewOptions = [
  { label: 'Day', value: 'day' },
  { label: 'Week', value: 'week' },
  { label: 'Month', value: 'month' },
]

/**
 * Basic example with three options
 */
export const Simple: Story = {
  args: {
    defaultValue: 'week',
    options: viewOptions,
  },
}

/**
 * Without a default selection - indicator only appears after user interaction
 */
export const Unselected: Story = {
  args: {
    options: viewOptions,
  },
}

/**
 * Nested inside a Field component with label
 */
export const WithField: Story = {
  render: () => (
    <Field
      label="Calendar View"
      helperText="Choose how to display your calendar"
    >
      <RadioSegmentButtons
        // oxlint-disable-next-line jsx_a11y/label-has-associated-control
        renderLabelElement={<BaseUiField.Item render={<label />} />}
        defaultValue="week"
        options={viewOptions}
      />
    </Field>
  ),
}

/**
 * Field with unselected state
 */
export const WithFieldUnselected: Story = {
  render: () => (
    <Field label="Display Mode" helperText="Select your preferred view">
      <RadioSegmentButtons
        // oxlint-disable-next-line jsx_a11y/label-has-associated-control
        renderLabelElement={<BaseUiField.Item render={<label />} />}
        options={[
          { label: 'Compact', value: 'compact' },
          { label: 'Default', value: 'default' },
          { label: 'Expanded', value: 'expanded' },
        ]}
      />
    </Field>
  ),
}

/**
 * Controlled component with external state
 */
export const Controlled: Story = {
  render: function Inner() {
    const [value, setValue] = useState<string>('list')
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        <RadioSegmentButtons
          value={value}
          onValueChange={setValue}
          options={[
            { label: 'List', value: 'list' },
            { label: 'Grid', value: 'grid' },
            { label: 'Board', value: 'board' },
          ]}
        />
        <p
          style={{
            fontSize: '0.75rem',
            color: 'var(--blocks-muted-foreground)',
          }}
        >
          Selected: {value}
        </p>
      </div>
    )
  },
}

/**
 * With disabled options
 */
export const WithDisabledOption: Story = {
  args: {
    defaultValue: 'active',
    options: [
      { label: 'Active', value: 'active' },
      { label: 'Pending', value: 'pending' },
      { label: 'Archived', value: 'archived', disabled: true },
    ],
  },
}

/**
 * Entire group disabled
 */
export const Disabled: Story = {
  args: {
    defaultValue: 'week',
    disabled: true,
    options: viewOptions,
  },
}

/**
 * Readonly — shows the selected value but prevents changes
 */
export const Readonly: Story = {
  args: {
    value: 'week',
    readOnly: true,
    options: viewOptions,
  },
}

/**
 * With numeric values
 */
export const NumericValues: Story = {
  args: {
    defaultValue: 12,
    options: [
      { label: '12h', value: 12 },
      { label: '24h', value: 24 },
      { label: '48h', value: 48 },
    ],
  },
}

/**
 * Two options (toggle-style)
 */
export const Toggle: Story = {
  args: {
    defaultValue: 'light',
    options: [
      { label: 'Light', value: 'light' },
      { label: 'Dark', value: 'dark' },
    ],
  },
}

/**
 * Many options
 */
export const ManyOptions: Story = {
  args: {
    defaultValue: 'all',
    options: [
      { label: 'All', value: 'all' },
      { label: 'Active', value: 'active' },
      { label: 'Pending', value: 'pending' },
      { label: 'Done', value: 'done' },
      { label: 'Archived', value: 'archived' },
    ],
  },
}

/**
 * With icons only (no text labels)
 */
export const IconsOnly: Story = {
  args: {
    defaultValue: 'grid',
    options: [
      { label: <List />, value: 'list' },
      { label: <LayoutGrid />, value: 'grid' },
      { label: <Table />, value: 'table' },
    ],
  },
}

/**
 * Icons with text labels
 */
export const IconsWithLabels: Story = {
  args: {
    defaultValue: 'list',
    options: [
      {
        label: (
          <>
            <List />
            List
          </>
        ),
        value: 'list',
      },
      {
        label: (
          <>
            <LayoutGrid />
            Grid
          </>
        ),
        value: 'grid',
      },
      {
        label: (
          <>
            <Table />
            Table
          </>
        ),
        value: 'table',
      },
    ],
  },
}

/**
 * Theme switcher with icons
 */
export const ThemeSwitcher: Story = {
  args: {
    defaultValue: 'system',
    options: [
      { label: <Sun />, value: 'light' },
      { label: <Monitor />, value: 'system' },
      { label: <Moon />, value: 'dark' },
    ],
  },
}

/**
 * Interaction test for SegmentIndicator positioning
 */
export const IndicatorTest: Story = {
  args: {
    defaultValue: 'day',
    options: viewOptions,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const radiogroup = canvas.getByRole('radiogroup')

    // Find the indicator element (direct child div with aria-hidden that has positioning styles)
    const findIndicator = () =>
      radiogroup.querySelector<HTMLElement>(':scope > div[aria-hidden="true"]')

    // Wait for indicator to render
    await waitFor(() => {
      expect(findIndicator()).toBeTruthy()
    })

    const indicator = findIndicator()
    expect(indicator?.style.left).toBeTruthy()
    expect(indicator?.style.width).toBeTruthy()

    const initialLeft = indicator?.style.left

    // Click on a different option
    await userEvent.click(canvas.getByText('Week'))

    // Verify indicator moved
    await waitFor(() => {
      expect(findIndicator()?.style.left).not.toBe(initialLeft)
    })

    // Click on third option
    const weekLeft = findIndicator()?.style.left
    await userEvent.click(canvas.getByText('Month'))

    // Verify indicator moved again
    await waitFor(() => {
      expect(findIndicator()?.style.left).not.toBe(weekLeft)
    })
  },
}
