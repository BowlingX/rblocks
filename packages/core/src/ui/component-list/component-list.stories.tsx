import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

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

const selectSpy = fn()
const isSelectable = (type: string) => type !== 'banner'

/** Categories collapse and match the search; click and Enter select available types. */
export const Grouped = meta.story({
  parameters: { a11y: { test: 'todo' } },
  render: () => (
    <ComponentList
      registry={mockComponentRegistry}
      onSelectType={selectSpy}
      isTypeSelectable={isSelectable}
      style={{ width: 480, height: 600 }}
    />
  ),
  play: async ({ canvasElement }) => {
    selectSpy.mockClear()
    const canvas = within(canvasElement)
    const option = (label: string) =>
      canvas.queryByRole('option', { name: label })

    await waitFor(() => expect(option('hero')).not.toBeNull())
    await userEvent.click(canvas.getByRole('button', { name: /^Sections/u }))
    await waitFor(() => expect(option('hero')).toBeNull())
    expect(option('card')).not.toBeNull()

    await userEvent.click(option('banner')!)
    expect(selectSpy).not.toHaveBeenCalled()

    await userEvent.click(option('card')!)
    expect(selectSpy).toHaveBeenLastCalledWith('card')

    const search = canvas.getByRole('combobox')
    await userEvent.type(search, 'layout')
    await waitFor(() => expect(canvas.getAllByRole('option')).toHaveLength(1))
    expect(option('section')).not.toBeNull()

    await userEvent.clear(search)
    await userEvent.type(search, 'hero{Enter}')
    expect(selectSpy).toHaveBeenLastCalledWith('hero')
    expect(search).toHaveValue('hero')
  },
})
