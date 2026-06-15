import { useState } from 'react'

import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { Breadcrumb, BreadcrumbSkeleton } from './breadcrumb.js'

const meta = preview.meta({
  title: 'UI/Breadcrumb',
  component: Breadcrumb,
  parameters: {
    layout: 'padded',
  },
})

/**
 * A single-segment breadcrumb. Marked as current page.
 */
export const SingleItem = meta.story({
  args: {
    items: [{ key: 'root', label: 'Workspace' }],
  },
})

/**
 * Multiple segments with clickable links for every entry except the last,
 * which is rendered as the current page.
 */
export const ClickableTrail = meta.story({
  render: function ClickableTrailStory() {
    const [last, setLast] = useState('Hero')

    return (
      <Breadcrumb
        items={[
          { key: 'doc', label: 'Landing page', onClick: () => setLast('Hero') },
          {
            key: 'section',
            label: 'Sections',
            onClick: () => setLast('Section'),
          },
          { key: 'current', label: last },
        ]}
      />
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const nav = await canvas.findByRole('navigation', { name: /breadcrumb/iu })
    expect(nav).toBeTruthy()

    const current = canvas.getByText('Hero')
    expect(current.getAttribute('aria-current')).toBe('page')

    const sectionsButton = canvas.getByRole('button', { name: 'Sections' })
    await userEvent.click(sectionsButton)

    expect(await canvas.findByText('Section')).toBeTruthy()
  },
})

/**
 * When more items are provided than `maxItems`, a non-interactive ellipsis
 * collapses the middle segments.
 */
export const Ellipsis = meta.story({
  args: {
    maxItems: 4,
    items: [
      { key: '1', label: 'Workspace', onClick: fn() },
      { key: '2', label: 'Pages', onClick: fn() },
      { key: '3', label: 'Marketing', onClick: fn() },
      { key: '4', label: 'Landing', onClick: fn() },
      { key: '5', label: 'Sections', onClick: fn() },
      { key: '6', label: 'Hero' },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByText('…')).toBeTruthy()
    expect(canvas.queryByText('Marketing')).toBeNull()
  },
})

/**
 * The `›` separator mirrors how the json-form error list renders its trail.
 */
export const ChevronSeparator = meta.story({
  args: {
    separator: '›',
    items: [
      { key: '1', label: 'Form', onClick: fn() },
      { key: '2', label: 'Option 1', variant: 'branch', onClick: fn() },
      { key: '3', label: 'Title' },
    ],
  },
})

/**
 * Skeleton placeholder for when fragment data is still loading.
 */
export const Loading = meta.story({
  render: () => <BreadcrumbSkeleton />,
})

/**
 * Keyboard accessibility: focusable links, current item is announced as page.
 */
export const Accessibility = meta.story({
  args: {
    items: [
      { key: '1', label: 'Workspace', onClick: fn() },
      { key: '2', label: 'Doc', onClick: fn() },
      { key: '3', label: 'Current' },
    ],
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    const buttons = canvas.getAllByRole('button')
    expect(buttons.length).toBe(2)

    buttons[0]!.focus()
    expect(document.activeElement).toBe(buttons[0])

    await userEvent.tab()
    expect(document.activeElement).toBe(buttons[1])

    const current = canvas.getByText('Current')
    expect(current.getAttribute('aria-current')).toBe('page')
  },
})
