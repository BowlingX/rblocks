import preview from '#.storybook/preview'
import { Text } from '#ui/text'

import { Accordion } from './accordion.js'

/**
 * An accordion component for collapsible content sections
 */
const meta = preview.meta({
  title: 'UI/Accordion',
  component: Accordion,
})

const defaultItems = [
  {
    value: 'item-1',
    title: 'General Settings',
    children: <Text>Configure your general application settings here.</Text>,
  },
  {
    value: 'item-2',
    title: 'Advanced Options',
    children: <Text>Advanced configuration options for power users.</Text>,
  },
  {
    value: 'item-3',
    title: 'Appearance',
    children: <Text>Customize the look and feel of your application.</Text>,
  },
]

/**
 * Default accordion with multiple items
 */
export const Default = meta.story({
  args: {
    items: defaultItems,
  },
})

/**
 * Accordion with first item open by default
 */
export const WithDefaultOpen = meta.story({
  args: {
    items: defaultItems,
    defaultValue: ['item-1'],
  },
})

/**
 * Accordion with multiple items open by default
 */
export const MultipleOpen = meta.story({
  args: {
    items: defaultItems,
    defaultValue: ['item-1', 'item-3'],
  },
})

/**
 * Accordion with a disabled item
 */
export const WithDisabledItem = meta.story({
  args: {
    items: [
      defaultItems[0]!,
      { ...defaultItems[1]!, disabled: true },
      defaultItems[2]!,
    ],
  },
})
