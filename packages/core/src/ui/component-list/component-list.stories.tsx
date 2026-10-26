import { expect, fn, userEvent, waitFor, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { findScrollParent } from '#ui/form/json-form/theme/templates/array-field/scroll-target.js'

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

function framesUntil(done: () => boolean, read: () => number[]) {
  return new Promise<number[][]>((resolve) => {
    const frames: number[][] = []
    const sample = () => {
      if (done()) {
        resolve(frames)
        return
      }
      frames.push(read())
      requestAnimationFrame(sample)
    }
    sample()
  })
}

const stuckList = () => (
  <ComponentList
    registry={mockComponentRegistry}
    style={{ width: 480, height: 400 }}
  />
)

async function scrollIntoContent(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  const option = (label: string) =>
    canvas.queryByRole('option', { name: label })
  await waitFor(() => expect(option('card')).not.toBeNull())

  const header = canvas.getByRole('button', { name: /^Content/u })
  const scroller = findScrollParent(header) as HTMLElement
  const scrollerTop = scroller.getBoundingClientRect().top
  const contentStart = header.getBoundingClientRect().top - scrollerTop
  scroller.scrollTop = contentStart + 80
  await waitFor(() =>
    expect(header.getBoundingClientRect().top).toBe(scrollerTop),
  )

  const card = option('card')!
  const tops = () => [
    header.getBoundingClientRect().top,
    card.getBoundingClientRect().top,
  ]
  return { option, header, scroller, contentStart, tops, before: tops() }
}

/** Collapsing a category below its stuck header animates from where the list is scrolled: the header and the items in view hold their place. */
export const CollapsesBelowStuckHeader = meta.story({
  render: stuckList,
  play: async ({ canvasElement }) => {
    const { option, header, scroller, contentStart, tops, before } =
      await scrollIntoContent(canvasElement)

    await userEvent.click(header)
    const frames = await framesUntil(() => option('card') === null, tops)

    expect(frames.length).toBeGreaterThan(2)
    expect(frames).toEqual(frames.map(() => before))
    expect(header.getBoundingClientRect().top).toBe(before[0])
    expect(option('banner')).toBeNull()
    expect(scroller.scrollTop).toBe(contentStart)
  },
})

/** Clicking the header again while it collapses opens the category back up, and the list returns to where it was. */
export const ReversesBelowStuckHeader = meta.story({
  render: stuckList,
  play: async ({ canvasElement }) => {
    const { option, header, scroller, contentStart, tops, before } =
      await scrollIntoContent(canvasElement)
    const list = scroller.firstElementChild as HTMLElement
    list.style.setProperty('--blocks-transition-fast', '1s ease-out')

    await userEvent.click(header)
    await userEvent.click(header)
    const frames = await framesUntil(
      () => list.dataset['motion'] === undefined,
      tops,
    )

    expect(frames).toEqual(frames.map(() => before))
    expect(tops()).toEqual(before)
    expect(option('banner')).not.toBeNull()
    expect(scroller.scrollTop).toBe(contentStart + 80)
  },
})
