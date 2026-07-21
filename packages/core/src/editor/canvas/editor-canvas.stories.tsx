import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { Button } from '#ui/button'

import { UndoManagerProvider } from '../undo-context.js'
import { CanvasFloatingBar } from './canvas-floating-bar.js'
import { EditorCanvasProvider } from './editor-canvas-context.js'
import { EditorCanvas } from './editor-canvas.js'

const ydoc = new Y.Doc()
const undoManager = new Y.UndoManager(ydoc.getMap('story'))

const meta = preview.meta({
  title: 'Editor/Canvas',
  component: EditorCanvas,
  parameters: {
    layout: 'fullscreen',
  },
})

export const WithControls = meta.story({
  render: () => (
    <UndoManagerProvider undoManager={undoManager}>
      <EditorCanvasProvider>
        <div style={{ position: 'relative', height: '100vh' }}>
          <EditorCanvas center>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 16,
                padding: 32,
              }}
            >
              <h2>Canvas Content</h2>
              <p>Try zooming with Cmd+= / Cmd+- or using the toolbar below.</p>
              <p>
                Hold Space to temporarily enable drag mode (when using select
                tool).
              </p>
              <Button>A Button</Button>
            </div>
          </EditorCanvas>
          <CanvasFloatingBar />
        </div>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)
    const trigger = await canvas.findByRole('button', { name: '100%' })
    await userEvent.click(trigger)
    await userEvent.click(
      await body.findByRole('menuitem', { name: /^Zoom In\b/u }),
    )
    await waitFor(() => expect(trigger).toHaveTextContent('120%'))
  },
})
