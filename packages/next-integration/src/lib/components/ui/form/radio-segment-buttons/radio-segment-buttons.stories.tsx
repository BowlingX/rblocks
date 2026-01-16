import type { Meta, StoryObj } from '@storybook/nextjs-vite'
import { useState } from 'react'
import {
  Squares2X2Icon,
  ListBulletIcon,
  TableCellsIcon,
  SunIcon,
  MoonIcon,
  ComputerDesktopIcon,
} from '@heroicons/react/20/solid'
import RadioSegmentButtons from './radio-segment-buttons'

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
            color: 'var(--blocks-color-neutral-500)',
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

const iconStyle = { width: '1rem', height: '1rem' }

/**
 * With icons only (no text labels)
 */
export const IconsOnly: Story = {
  args: {
    defaultValue: 'grid',
    options: [
      { label: <ListBulletIcon style={iconStyle} />, value: 'list' },
      { label: <Squares2X2Icon style={iconStyle} />, value: 'grid' },
      { label: <TableCellsIcon style={iconStyle} />, value: 'table' },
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
          <span
            style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}
          >
            <ListBulletIcon style={iconStyle} />
            List
          </span>
        ),
        value: 'list',
      },
      {
        label: (
          <span
            style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}
          >
            <Squares2X2Icon style={iconStyle} />
            Grid
          </span>
        ),
        value: 'grid',
      },
      {
        label: (
          <span
            style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}
          >
            <TableCellsIcon style={iconStyle} />
            Table
          </span>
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
      { label: <SunIcon style={iconStyle} />, value: 'light' },
      { label: <ComputerDesktopIcon style={iconStyle} />, value: 'system' },
      { label: <MoonIcon style={iconStyle} />, value: 'dark' },
    ],
  },
}
