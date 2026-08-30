import {
  storyComponentRegistry,
  storyDocument,
} from '@rblocks/core/editor/stories/dnd.story-fixtures.jsx'
import { frameDocument } from '@rblocks/core/frame/__fixtures__/frame-document.js'
import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { documentTarget } from '#app/__fixtures__/targets.js'
import { MCP_APP_VERIFY_PATH } from '#tools/render/app-options.js'

import type { PreviewState } from '../snapshot/use-preview.js'

import { AppConfigProvider, type McpAppConfig } from '../config-context.js'
import { FullscreenView } from './fullscreen-view.js'

const exit = fn()

const previewState: PreviewState = {
  target: documentTarget(),
  content: { document: storyDocument, deleted: false },
  loading: false,
  error: null,
  retry: fn(),
  onRenderError: fn(),
  refresh: fn(),
}

const config: McpAppConfig = {
  renderer: { registry: storyComponentRegistry },
  editorUrl: '/editor',
  verifyUrl: MCP_APP_VERIFY_PATH,
}

/** The editor's preview frame around a rendered document, as the app shows it in fullscreen. */
const meta = preview.meta({
  title: 'App/FullscreenView',
  component: FullscreenView,
  parameters: { layout: 'fullscreen' },
  args: { preview: previewState, onExit: exit },
  beforeEach: () => {
    exit.mockClear()
  },
  render: (args) => (
    <AppConfigProvider value={config}>
      <FullscreenView {...args} />
    </AppConfigProvider>
  ),
})

export const Default = meta.story({
  play: async ({ canvasElement }) => {
    await frameDocument(canvasElement, 'Preview banner')
    const canvas = within(canvasElement)
    expect(canvasElement.querySelector('[aria-haspopup="menu"]')).not.toBeNull()
    await userEvent.click(
      canvas.getByRole('button', { name: 'Exit fullscreen' }),
    )
    expect(exit).toHaveBeenCalledTimes(1)
  },
})

/** The chrome is on screen before the first snapshot; only the body waits. */
export const FirstLoad = meta.story({
  args: { preview: { ...previewState, content: null, loading: true } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    canvas.getByRole('button', { name: 'Exit fullscreen' })
    canvas.getByRole('status', { name: 'Loading preview.' })
    expect(canvasElement.querySelector('iframe')).toBeNull()
  },
})

/** The badge rides in the fullscreen topbar too. */
export const Deleted = meta.story({
  args: {
    preview: {
      ...previewState,
      content: { document: storyDocument, deleted: true },
    },
  },
  play: async ({ canvasElement }) => {
    await within(canvasElement).findByText('Deleted')
  },
})
