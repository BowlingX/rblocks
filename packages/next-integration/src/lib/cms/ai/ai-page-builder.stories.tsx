import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { useMemo } from 'react';
import * as Y from 'yjs';
import { createPageDocument } from '../document';
import { componentRegistry, schemaRegistry } from '../registry';
import { PageRenderer } from '../renderer';
import { AIPageBuilder } from './ai-page-builder';

const meta: Meta<typeof AIPageBuilder> = {
  title: 'CMS/AI Page Builder',
  component: AIPageBuilder,
  parameters: {
    layout: 'fullscreen',
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', display: 'flex' }}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof AIPageBuilder>;

/**
 * Story wrapper that creates a fresh Yjs document and PageDocument.
 */
function AIPageBuilderDemo() {
  const { doc } = useMemo(() => {
    const ydoc = new Y.Doc();
    const doc = createPageDocument({ ydoc, registry: schemaRegistry });

    // Initialize root node
    if (!ydoc.getMap('structure').has('root')) {
      const structure = ydoc.getMap('structure');
      const values = ydoc.getMap('values');
      structure.set('root', new Y.Map());
      values.set('root', new Y.Map([['type', 'root']]));
    }

    return { doc, ydoc };
  }, []);

  return (
    <>
      {/* AI Chat Panel */}
      <div
        style={{
          width: 400,
          borderRight: '1px solid #e5e7eb',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div
          style={{
            padding: '16px',
            borderBottom: '1px solid #e5e7eb',
            fontWeight: 600,
          }}
        >
          AI Page Builder
        </div>
        <div style={{ flex: 1, overflow: 'hidden' }}>
          <AIPageBuilder doc={doc} registry={componentRegistry} />
        </div>
      </div>

      {/* Preview Panel */}
      <div style={{ flex: 1, padding: 24, overflow: 'auto' }}>
        <div
          style={{
            marginBottom: 16,
            fontWeight: 600,
            color: '#6b7280',
          }}
        >
          Page Preview
        </div>
        <div
          style={{
            border: '1px solid #e5e7eb',
            borderRadius: 8,
            padding: 24,
            minHeight: 400,
            background: '#fff',
          }}
        >
          <PageRenderer doc={doc} registry={componentRegistry} />
        </div>
      </div>
    </>
  );
}

export const Default: Story = {
  render: () => <AIPageBuilderDemo />,
};

/**
 * Story showing just the chat interface.
 */
function ChatOnlyDemo() {
  const { doc } = useMemo(() => {
    const ydoc = new Y.Doc();
    const doc = createPageDocument({ ydoc, registry: schemaRegistry });

    // Initialize root node
    const structure = ydoc.getMap('structure');
    const values = ydoc.getMap('values');
    if (!structure.has('root')) {
      structure.set('root', new Y.Map());
      values.set('root', new Y.Map([['type', 'root']]));
    }

    return { doc };
  }, []);

  return (
    <div style={{ width: 400, height: '100%' }}>
      <AIPageBuilder doc={doc} registry={componentRegistry} />
    </div>
  );
}

export const ChatOnly: Story = {
  render: () => <ChatOnlyDemo />,
};
