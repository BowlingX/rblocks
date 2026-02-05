import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { AlignCenter } from '@untitledui/icons/AlignCenter';
import { AlignLeft } from '@untitledui/icons/AlignLeft';
import { AlignRight } from '@untitledui/icons/AlignRight';
import { Cursor04 } from '@untitledui/icons/Cursor04';
import { Grid01 } from '@untitledui/icons/Grid01';
import { Hand } from '@untitledui/icons/Hand';
import { List } from '@untitledui/icons/List';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { ToggleGroup } from './toggle-group';

/**
 * A group of toggle buttons with shared state.
 */
const meta: Meta<typeof ToggleGroup> = {
  title: 'UI/ToggleGroup',
  component: ToggleGroup,
  parameters: {
    layout: 'centered',
  },
  args: {
    onValueChange: fn(),
  },
};

export default meta;

type Story = StoryObj<typeof ToggleGroup>;

/**
 * Single selection toggle group (default)
 */
export const Default: Story = {
  render: (args) => (
    <ToggleGroup {...args} defaultValue={['left']}>
      <ToggleGroup.Item
        value="left"
        icon={<AlignLeft />}
        aria-label="Align left"
      />
      <ToggleGroup.Item
        value="center"
        icon={<AlignCenter />}
        aria-label="Align center"
      />
      <ToggleGroup.Item
        value="right"
        icon={<AlignRight />}
        aria-label="Align right"
      />
    </ToggleGroup>
  ),
};

/**
 * Tool selection (pointer vs hand)
 */
export const ToolSelection: Story = {
  render: (args) => (
    <ToggleGroup {...args} defaultValue={['pointer']}>
      <ToggleGroup.Item
        value="pointer"
        icon={<Cursor04 />}
        aria-label="Select tool"
      />
      <ToggleGroup.Item value="hand" icon={<Hand />} aria-label="Hand tool" />
    </ToggleGroup>
  ),
};

/**
 * View mode selection
 */
export const ViewMode: Story = {
  render: (args) => (
    <ToggleGroup {...args} defaultValue={['list']}>
      <ToggleGroup.Item value="list" icon={<List />} aria-label="List view" />
      <ToggleGroup.Item value="grid" icon={<Grid01 />} aria-label="Grid view" />
    </ToggleGroup>
  ),
};

/**
 * Multiple selection enabled
 */
export const MultipleSelection: Story = {
  render: (args) => (
    <ToggleGroup {...args} multiple defaultValue={['left']}>
      <ToggleGroup.Item
        value="left"
        icon={<AlignLeft />}
        aria-label="Align left"
      />
      <ToggleGroup.Item
        value="center"
        icon={<AlignCenter />}
        aria-label="Align center"
      />
      <ToggleGroup.Item
        value="right"
        icon={<AlignRight />}
        aria-label="Align right"
      />
    </ToggleGroup>
  ),
};

/**
 * Disabled toggle group
 */
export const Disabled: Story = {
  render: (args) => (
    <ToggleGroup {...args} disabled defaultValue={['left']}>
      <ToggleGroup.Item
        value="left"
        icon={<AlignLeft />}
        aria-label="Align left"
      />
      <ToggleGroup.Item
        value="center"
        icon={<AlignCenter />}
        aria-label="Align center"
      />
      <ToggleGroup.Item
        value="right"
        icon={<AlignRight />}
        aria-label="Align right"
      />
    </ToggleGroup>
  ),
};
