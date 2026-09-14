import { useState } from 'react'

import { RouterProvider, createMemoryRouter } from 'react-router'
import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'

import { messages } from '../app.lang.js'
import {
  Empty,
  Failed,
  Loading,
  RouteFailed,
  Standalone,
  Waiting,
} from './states.js'

const retry = fn()

/** What the preview page shows while it has no document to render. */
const meta = preview.meta({
  title: 'App/States',
})

/** Opened directly in a browser rather than by an MCP client. */
export const StandaloneHint = meta.story({
  render: () => <Standalone editorUrl="/editor" />,
  play: async ({ canvasElement }) => {
    expect(
      within(canvasElement).getByRole('link', { name: 'Open the editor' }),
    ).toHaveAttribute('href', '/editor')
  },
})

export const WaitingForHost = meta.story({
  render: () => <Waiting />,
})

export const LoadingSnapshot = meta.story({
  render: () => <Loading />,
  play: async ({ canvasElement }) => {
    expect(canvasElement.querySelector('[aria-busy="true"]')).not.toBeNull()
  },
})

export const NothingToRender = meta.story({
  render: () => <Empty />,
})

/** Tool errors arrive as text from the server; the retry re-reads the snapshot. */
export const FailedWithRetry = meta.story({
  beforeEach: () => {
    retry.mockClear()
  },
  render: () => (
    <Failed message="The snapshot could not be read." onRetry={retry} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByRole('alert')).toHaveTextContent(
      'The snapshot could not be read.',
    )
    await userEvent.click(canvas.getByRole('button', { name: 'Retry' }))
    expect(retry).toHaveBeenCalledTimes(1)
  },
})

/** The app's own failures are message descriptors without a retry. */
export const FailedToRender = meta.story({
  render: () => <Failed message={messages.renderFailed} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(canvas.getByRole('alert')).toHaveTextContent(
      'The preview failed to render.',
    )
    expect(canvas.queryByRole('button')).toBeNull()
  },
})

function BrokenView(): never {
  throw new Error('The inline canvas view crashed')
}

function CrashedRouter() {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', Component: BrokenView, ErrorBoundary: RouteFailed },
    ]),
  )
  return <RouterProvider router={router} />
}

/** A view that threw while rendering; its stack trace can be copied. */
export const RouteCrashed = meta.story({
  parameters: { layout: 'padded' },
  render: () => <CrashedRouter />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    expect(await canvas.findByRole('alert')).toHaveTextContent(
      'The preview failed to render.',
    )
    expect(canvas.getByRole('button', { name: 'Copy details' })).toBeVisible()
  },
})
