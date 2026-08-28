import {
  storyComponentRegistry,
  storyDocument,
} from '@rblocks/core/editor/stories/dnd.story-fixtures.jsx'
import { frameDocument } from '@rblocks/core/frame/__fixtures__/frame-document.js'
import { expect, fn, userEvent, within } from 'storybook/test'

import preview from '#.storybook/preview'
import { MCP_APP_VERIFY_PATH } from '#tools/render/app-options.js'

import { AppConfigProvider, type McpAppConfig } from '../config-context.js'
import { FullscreenView } from './fullscreen-view.js'

const exit = fn()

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
  args: {
    document: storyDocument,
    revealKey: 'story',
    onExit: exit,
    onErrorChange: fn(),
  },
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
