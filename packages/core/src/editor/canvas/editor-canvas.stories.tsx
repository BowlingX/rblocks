import type { Meta, StoryObj } from '@storybook/react-vite'

import * as Y from 'yjs'

import { Button } from '#ui/button'

import { UndoManagerProvider } from '../undo-context.js'
import { EditorCanvasProvider } from './editor-canvas-context.js'
import { EditorCanvas } from './editor-canvas.js'

const ydoc = new Y.Doc()
const undoManager = new Y.UndoManager(ydoc.getMap('story'))

const meta: Meta<typeof EditorCanvas> = {
  title: 'Editor/Canvas',
  component: EditorCanvas,
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta
type Story = StoryObj<typeof EditorCanvas>

export const WithControls: Story = {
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
        </div>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  ),
}
