import { useState } from 'react'

import { RouterProvider, createMemoryRouter } from 'react-router'
import { expect, within } from 'storybook/test'

import preview from '#.storybook/preview'

import {
  RootErrorBoundary,
  RouteErrorBoundary,
} from './route-error-boundary.js'

function BrokenRoute(): never {
  throw new Error('The document route crashed')
}

function CrashedRouter({ boundary }: { boundary: typeof RouteErrorBoundary }) {
  const [router] = useState(() =>
    createMemoryRouter([
      { path: '/', Component: BrokenRoute, ErrorBoundary: boundary },
    ]),
  )
  return <RouterProvider router={router} />
}

/** Replaces a route that threw while rendering; the stack trace can be copied for a bug report. */
const meta = preview.meta({
  title: 'App/RouteErrorBoundary',
  parameters: { layout: 'fullscreen' },
})

export const Crashed = meta.story({
  render: () => <CrashedRouter boundary={RouteErrorBoundary} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    await expect(await canvas.findByText('Something went wrong')).toBeVisible()
    await expect(
      canvas.getByRole('button', { name: 'Copy details' }),
    ).toBeVisible()
  },
})

/** The top-level variant covers the page, since nothing else paints a background there. */
export const CrashedAtRoot = meta.story({
  render: () => <CrashedRouter boundary={RootErrorBoundary} />,
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Something went wrong'),
    ).toBeVisible()
  },
})
