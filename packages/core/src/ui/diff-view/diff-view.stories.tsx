import { expect, waitFor } from 'storybook/test'

import preview from '#.storybook/preview'

import { DiffViewSkeleton } from './diff-view-skeleton.js'
import { DiffView } from './diff-view.js'

const BEFORE = JSON.stringify(
  {
    root: [
      { type: 'heading', text: 'Hello' },
      { type: 'paragraph', text: 'Old copy' },
    ],
  },
  null,
  2,
)

const AFTER = JSON.stringify(
  {
    root: [
      { type: 'heading', text: 'Hello world' },
      { type: 'paragraph', text: 'New copy' },
      { type: 'image', src: 'hero.png' },
    ],
  },
  null,
  2,
)

/** Syntax-highlighted diff of two texts; the renderer loads on first use and follows the theme. */
const meta = preview.meta({
  title: 'UI/DiffView',
  component: DiffView,
  parameters: { layout: 'padded' },
  args: { before: BEFORE, after: AFTER, name: 'content.json' },
})

async function renderedText(canvasElement: HTMLElement) {
  return waitFor(() => {
    const host = canvasElement.querySelector('diffs-container')
    const text = host?.shadowRoot?.textContent ?? ''
    expect(text).toContain('New copy')
    return text
  })
}

export const Split = meta.story({
  play: async ({ canvasElement }) => {
    const text = await renderedText(canvasElement)
    expect(text).toContain('Old copy')
  },
})

export const Unified = meta.story({
  args: { layout: 'unified' },
  play: async ({ canvasElement }) => {
    await renderedText(canvasElement)
  },
})

export const Addition = meta.story({
  args: { before: '' },
  play: async ({ canvasElement }) => {
    await renderedText(canvasElement)
  },
})

/** The placeholder shown while the renderer or its highlighter loads. */
export const Skeleton = meta.story({
  render: (args) => (
    <DiffViewSkeleton lines={8} layout={args.layout ?? 'split'} />
  ),
  play: async ({ canvasElement }) => {
    await expect(
      canvasElement.querySelector('[aria-busy="true"]'),
    ).not.toBeNull()
  },
})
