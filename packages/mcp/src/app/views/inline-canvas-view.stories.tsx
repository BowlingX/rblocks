import { expect, fn, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { storyAppConfig } from '#app/__fixtures__/app-config.js'
import { documentTarget } from '#app/__fixtures__/targets.js'

import type { PreviewState } from '../snapshot/use-preview.js'

import { AppConfigProvider } from '../config-context.js'
import { InlineCanvasView } from './inline-canvas-view.js'

const NOTHING_PUBLISHED =
  'Nothing is published for this document, or this token cannot read published content.'

const previewState: PreviewState = {
  target: documentTarget({ name: 'homepage' }),
  content: null,
  loading: false,
  error: NOTHING_PUBLISHED,
  retry: fn(),
  onRenderError: fn(),
  refresh: fn(),
}

/** The inline preview chrome around a body that has no document to show. */
const meta = preview.meta({
  title: 'App/InlineCanvasView',
  component: InlineCanvasView,
  parameters: { layout: 'fullscreen' },
  args: { preview: previewState },
  render: (args) => (
    <AppConfigProvider value={storyAppConfig}>
      <InlineCanvasView {...args} />
    </AppConfigProvider>
  ),
})

/** The failure and the topbar together: the fixed chrome must not paint over the message. */
export const FailedBelowTopbar = meta.story({
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const topbar = canvasElement.querySelector('[data-blocks-topbar]')!
    const alert = canvas.getByRole('alert')
    expect(alert).toHaveTextContent(NOTHING_PUBLISHED)
    expect(alert.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      topbar.getBoundingClientRect().bottom,
    )
    canvas.getByRole('button', { name: 'Retry' })
  },
})

/** The skeleton shows the same offset while the first snapshot is still on its way. */
export const LoadingBelowTopbar = meta.story({
  args: { preview: { ...previewState, error: null, loading: true } },
  play: async ({ canvasElement }) => {
    const topbar = canvasElement.querySelector('[data-blocks-topbar]')!
    const skeleton = within(canvasElement).getByRole('status', {
      name: 'Loading preview.',
    })
    expect(skeleton.getBoundingClientRect().top).toBeGreaterThanOrEqual(
      topbar.getBoundingClientRect().bottom,
    )
  },
})
