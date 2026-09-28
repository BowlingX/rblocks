import preview from '#.storybook/preview'

import { mockComponentRegistry } from './component-list.fixtures.js'
import { ComponentList } from './component-list.js'

/**
 * Displays a searchable grid of available CMS components with live previews.
 * Each component is rendered from its schema defaults inside a scaled iframe.
 */
const meta = preview.meta({
  title: 'CMS/ComponentList',
  component: ComponentList,
  parameters: {
    layout: 'centered',
  },
})

/**
 * Default component list showing all available components in a 2-column grid
 */
export const Default = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => (
    <ComponentList
      registry={mockComponentRegistry}
      style={{ width: 480, height: 600 }}
    />
  ),
})

/**
 * Narrow variant suitable for a sidebar panel
 */
export const Narrow = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => (
    <ComponentList
      registry={mockComponentRegistry}
      style={{ width: 320, height: 500 }}
    />
  ),
})
