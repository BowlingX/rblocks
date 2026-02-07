import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { Button } from '@/lib/components/ui/button';
import { EditorCanvas } from './editor-canvas';
import { EditorCanvasProvider } from './editor-canvas-context';

const meta: Meta<typeof EditorCanvas> = {
  title: 'Editor/EditorCanvas',
  component: EditorCanvas,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof EditorCanvas>;

export const WithControls: Story = {
  render: () => (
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
  ),
};
