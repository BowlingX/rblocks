import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useRef } from 'react';
import InfiniteCanvas, {
  CanvasItem,
  CanvasLayout,
  type InfiniteCanvasRef,
  useCanvasControls,
} from './infinite-canvas';

const meta: Meta<typeof InfiniteCanvas> = {
  title: 'UI/InfiniteCanvas',
  component: InfiniteCanvas,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj<typeof InfiniteCanvas>;

// Demo card component
const Card = ({
  title,
  color,
  id,
}: {
  title: string;
  color: string;
  id?: string;
}) => (
  <div
    id={id}
    className="flex h-full w-full flex-col items-center justify-center rounded-lg p-4 shadow-lg"
    style={{ backgroundColor: color }}
  >
    <h3 className="text-lg font-bold text-white">{title}</h3>
  </div>
);

// Navigation controls component
const NavigationControls = ({
  items,
}: {
  items: { id: string; label: string }[];
}) => {
  const controls = useCanvasControls();

  const handleNavigate = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      controls.animateToElement(element, { padding: 100 });
    }
  };

  const handleFit = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      controls.fitToElement(element, { padding: 100 });
    }
  };

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 rounded-lg bg-white p-4 shadow-xl">
      <h4 className="mb-2 font-semibold">Navigate to:</h4>
      {items.map((item) => (
        <div key={item.id} className="flex gap-2">
          <button
            type="button"
            onClick={() => handleNavigate(item.id)}
            className="rounded bg-blue-500 px-3 py-1 text-sm text-white hover:bg-blue-600"
          >
            {item.label}
          </button>
          <button
            type="button"
            onClick={() => handleFit(item.id)}
            className="rounded bg-green-500 px-3 py-1 text-sm text-white hover:bg-green-600"
          >
            Fit
          </button>
        </div>
      ))}
      <hr className="my-2" />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => controls.zoomTo(0.5)}
          className="rounded bg-gray-500 px-3 py-1 text-sm text-white hover:bg-gray-600"
        >
          50%
        </button>
        <button
          type="button"
          onClick={() => controls.zoomTo(1)}
          className="rounded bg-gray-500 px-3 py-1 text-sm text-white hover:bg-gray-600"
        >
          100%
        </button>
        <button
          type="button"
          onClick={() => controls.zoomTo(2)}
          className="rounded bg-gray-500 px-3 py-1 text-sm text-white hover:bg-gray-600"
        >
          200%
        </button>
      </div>
      <button
        type="button"
        onClick={() => controls.resetView()}
        className="mt-2 rounded bg-red-500 px-3 py-1 text-sm text-white hover:bg-red-600"
      >
        Reset View
      </button>
    </div>
  );
};

export const Default: Story = {
  render: () => (
    <InfiniteCanvas showGrid gridSize={50}>
      <CanvasItem x={100} y={100} width={200} height={150} id="card-1">
        <Card title="Card 1" color="#3b82f6" id="card-1-inner" />
      </CanvasItem>
      <CanvasItem x={400} y={100} width={200} height={150} id="card-2">
        <Card title="Card 2" color="#10b981" />
      </CanvasItem>
      <CanvasItem x={250} y={300} width={200} height={150} id="card-3">
        <Card title="Card 3" color="#f59e0b" />
      </CanvasItem>

      <NavigationControls
        items={[
          { id: 'card-1', label: 'Card 1' },
          { id: 'card-2', label: 'Card 2' },
          { id: 'card-3', label: 'Card 3' },
        ]}
      />
    </InfiniteCanvas>
  ),
};

export const GridLayout: Story = {
  render: () => (
    <InfiniteCanvas showGrid gridSize={30} gridColor="rgba(100, 100, 255, 0.2)">
      <CanvasLayout
        layout="grid"
        x={50}
        y={50}
        columns={4}
        gap={30}
        itemWidth={180}
        itemHeight={120}
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <Card
            // biome-ignore lint/suspicious/noArrayIndexKey: ignore
            key={i}
            title={`Item ${i + 1}`}
            color={`hsl(${i * 30}, 70%, 50%)`}
            id={`grid-item-${i}`}
          />
        ))}
      </CanvasLayout>

      <NavigationControls
        items={[
          { id: 'grid-item-0', label: 'First' },
          { id: 'grid-item-5', label: 'Middle' },
          { id: 'grid-item-11', label: 'Last' },
        ]}
      />
    </InfiniteCanvas>
  ),
};

export const HorizontalLayout: Story = {
  render: () => (
    <InfiniteCanvas showGrid>
      <CanvasLayout
        layout="horizontal"
        x={50}
        y={100}
        gap={40}
        itemWidth={250}
        itemHeight={200}
      >
        {Array.from({ length: 8 }).map((_, i) => (
          <Card
            // biome-ignore lint/suspicious/noArrayIndexKey: ignore
            key={i}
            title={`Slide ${i + 1}`}
            color={`hsl(${200 + i * 20}, 60%, 45%)`}
            id={`slide-${i}`}
          />
        ))}
      </CanvasLayout>

      <NavigationControls
        items={Array.from({ length: 8 }).map((_, i) => ({
          id: `slide-${i}`,
          label: `Slide ${i + 1}`,
        }))}
      />
    </InfiniteCanvas>
  ),
};

export const MixedContent: Story = {
  render: () => (
    <InfiniteCanvas
      showGrid
      gridSize={40}
      initialTranslateX={100}
      initialTranslateY={100}
    >
      {/* Free positioned items */}
      <CanvasItem x={0} y={0} width={300} height={200} id="hero">
        <div className="flex h-full w-full flex-col items-center justify-center rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 p-6 text-white shadow-2xl">
          <h1 className="text-2xl font-bold">Hero Section</h1>
          <p className="text-sm opacity-80">Navigate around the canvas!</p>
        </div>
      </CanvasItem>

      {/* A grid layout positioned elsewhere */}
      <CanvasLayout
        layout="grid"
        x={400}
        y={0}
        columns={2}
        gap={20}
        itemWidth={150}
        itemHeight={100}
      >
        {['Red', 'Green', 'Blue', 'Yellow'].map((color, _i) => (
          <Card
            key={color}
            title={color}
            color={
              // biome-ignore lint/style/noNonNullAssertion: ignore
              {
                Red: '#ef4444',
                Green: '#22c55e',
                Blue: '#3b82f6',
                Yellow: '#eab308',
              }[color]!
            }
            id={`color-${color.toLowerCase()}`}
          />
        ))}
      </CanvasLayout>

      {/* Vertical list */}
      <CanvasLayout
        layout="vertical"
        x={0}
        y={250}
        gap={15}
        itemWidth={200}
        itemHeight={80}
      >
        {['Task 1', 'Task 2', 'Task 3'].map((task, i) => (
          <div
            key={task}
            id={`task-${i}`}
            className="flex h-full w-full items-center justify-center rounded bg-slate-700 text-white shadow"
          >
            {task}
          </div>
        ))}
      </CanvasLayout>

      <NavigationControls
        items={[
          { id: 'hero', label: 'Hero' },
          { id: 'color-red', label: 'Red' },
          { id: 'color-blue', label: 'Blue' },
          { id: 'task-0', label: 'Task 1' },
        ]}
      />
    </InfiniteCanvas>
  ),
};

// Using ref for external control
export const WithRef: Story = {
  render: function WithRefStory() {
    const canvasRef = useRef<InfiniteCanvasRef>(null);

    const handleNavigate = (id: string) => {
      const element = document.getElementById(id);
      if (element && canvasRef.current) {
        canvasRef.current.animateToElement(element, { padding: 50 });
      }
    };

    return (
      <>
        <InfiniteCanvas ref={canvasRef} showGrid>
          <CanvasItem x={100} y={100} width={200} height={150} id="ref-card-1">
            <Card title="Card A" color="#6366f1" />
          </CanvasItem>
          <CanvasItem x={500} y={300} width={200} height={150} id="ref-card-2">
            <Card title="Card B" color="#ec4899" />
          </CanvasItem>
        </InfiniteCanvas>

        <div className="fixed top-4 left-4 z-50 rounded bg-white p-4 shadow-xl">
          <h4 className="mb-2 font-semibold">External Controls (via ref)</h4>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleNavigate('ref-card-1')}
              className="rounded bg-indigo-500 px-3 py-1 text-white"
            >
              Go to A
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('ref-card-2')}
              className="rounded bg-pink-500 px-3 py-1 text-white"
            >
              Go to B
            </button>
            <button
              type="button"
              onClick={() => canvasRef.current?.resetView()}
              className="rounded bg-gray-500 px-3 py-1 text-white"
            >
              Reset
            </button>
          </div>
        </div>
      </>
    );
  },
};
