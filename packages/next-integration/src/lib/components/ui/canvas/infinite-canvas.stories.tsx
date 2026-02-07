import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Button } from '../button';
import { FloatingBottomBar } from '../layout/floating-bottom-bar/floating-bottom-bar';
import { useCanvasKeyBindings } from './hooks/useCanvasKeyBindings';
import { InfiniteCanvas, type InfiniteCanvasRef } from './infinite-canvas';

const meta: Meta<typeof InfiniteCanvas> = {
  title: 'UI/InfiniteCanvas',
  component: InfiniteCanvas,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof InfiniteCanvas>;

export const Default: Story = {
  render: () => (
    <InfiniteCanvas center>
      <Button>This is a Button</Button>
    </InfiniteCanvas>
  ),
};

export const WithControls: Story = {
  render: function WithControlsStory() {
    const canvasRef = useRef<InfiniteCanvasRef>(null);
    const [tool, setTool] = useState<'select' | 'hand'>('select');
    const [zoom, setZoom] = useState(100);

    const canvasElementRef = useMemo(
      () => ({
        get current() {
          return canvasRef.current?.canvasElement ?? null;
        },
      }),
      [],
    );

    const controlsRef = useMemo(
      () => ({
        get current() {
          return canvasRef.current;
        },
      }),
      [],
    );

    const handleScaleChange = useCallback((scale: number) => {
      setZoom(Math.round(scale * 100));
    }, []);

    const handleToolChange = useCallback((newTool: 'select' | 'hand') => {
      setTool(newTool);
      canvasRef.current?.setDragModeEnabled(newTool === 'hand');
    }, []);

    useCanvasKeyBindings({
      controlsRef,
      tool,
      canvasRef: canvasElementRef,
    });

    return (
      <div style={{ position: 'relative', height: '100vh' }}>
        <InfiniteCanvas
          ref={canvasRef}
          center
          onScaleChange={handleScaleChange}
        >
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
        </InfiniteCanvas>
        <FloatingBottomBar
          tool={tool}
          onToolChange={handleToolChange}
          zoom={zoom}
          onZoomIn={() => canvasRef.current?.zoomIn()}
          onZoomOut={() => canvasRef.current?.zoomOut()}
          onZoomTo100={() => canvasRef.current?.resetView()}
          onZoomToFit={() => canvasRef.current?.fitToContent()}
        />
      </div>
    );
  },
};
