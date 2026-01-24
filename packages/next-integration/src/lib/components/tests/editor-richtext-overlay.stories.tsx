'use client';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { type ReactNode, useCallback, useRef } from 'react';
import * as Y from 'yjs';
import { createPageDocument } from '@/lib/cms/document';
import { componentRegistry, schemaRegistry } from '@/lib/cms/registry';
import { PageRenderer } from '@/lib/cms/renderer';
import { EditorVisualOverlay } from '@/lib/components/tests/editor-visual-overlay';
import InfiniteCanvas, {
  type InfiniteCanvasRef,
} from '@/lib/components/ui/canvas/infinite-canvas';
import { defineComponent, field } from '@/lib/schema/cms';
import { EditorEventLayer } from './editor-event-layer';
import { EditorIframe } from './editor-iframe';
import { EditorProvider } from './editor-provider';
import { RichTextEditorOverlay } from './editor-richtext-overlay';
import styles from './editor-richtext-overlay.stories.module.css';
import { useEditorStore } from './editor-store';

// =============================================================================
// Mock RichText Component Schema
// =============================================================================

const richTextBlockSchema = defineComponent({
  type: 'richTextBlock',
  props: field.object({
    content: field.richtext({ label: 'Content' }),
  }),
});

// Schema with nodeClasses for styled paragraphs
const styledRichTextBlockSchema = defineComponent({
  type: 'styledRichTextBlock',
  props: field.object({
    content: field.richtext({
      label: 'Content',
      nodeClasses: {
        paragraph: styles.paragraph,
        heading: styles.heading,
      },
    }),
  }),
});

// Simple RichText Block Component
function RichTextBlock({ content }: { content: ReactNode }) {
  return (
    <div
      style={{
        padding: '16px',
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        background: '#fff',
        minHeight: '60px',
      }}
    >
      {content}
    </div>
  );
}

// Extended registry with richtext component
const storySchemaRegistry = {
  ...schemaRegistry,
  richTextBlock: richTextBlockSchema,
} as const;

const storyComponentRegistry = {
  ...componentRegistry,
  richTextBlock: { schema: richTextBlockSchema, component: RichTextBlock },
} as const;

// Styled registry with nodeClasses
const styledSchemaRegistry = {
  ...schemaRegistry,
  styledRichTextBlock: styledRichTextBlockSchema,
} as const;

const styledComponentRegistry = {
  ...componentRegistry,
  styledRichTextBlock: {
    schema: styledRichTextBlockSchema,
    component: RichTextBlock,
  },
} as const;

// =============================================================================
// Helper: Create document with RichText content
// =============================================================================

function createRichTextDocument() {
  const ydoc = new Y.Doc();
  const doc = createPageDocument({ ydoc, registry: storySchemaRegistry });

  // Add a richtext block to root
  const blockId = doc.addNode('root', 'richTextBlock', {});

  // Get the richtext fragment and add some content
  const fragment = doc.getRichTextFragment(blockId, 'content');
  if (fragment) {
    const paragraph = new Y.XmlElement('paragraph');
    paragraph.insert(0, [
      new Y.XmlText('Double-click here to edit this text.'),
    ]);
    fragment.insert(0, [paragraph]);
  }

  // Add another richtext block
  const block2Id = doc.addNode('root', 'richTextBlock', {});
  const fragment2 = doc.getRichTextFragment(block2Id, 'content');
  if (fragment2) {
    const p1 = new Y.XmlElement('paragraph');
    p1.insert(0, [new Y.XmlText('This is another editable text block.')]);
    fragment2.insert(0, [p1]);

    const p2 = new Y.XmlElement('paragraph');
    p2.insert(0, [new Y.XmlText('It has multiple paragraphs.')]);
    fragment2.insert(1, [p2]);
  }

  // Add an empty richtext block
  doc.addNode('root', 'richTextBlock', {});

  return { ydoc, doc };
}

// Create document once at module level for stable reference
const { doc: storyDoc } = createRichTextDocument();

// =============================================================================
// Helper: Create styled document with RichText content
// =============================================================================

function createStyledRichTextDocument() {
  const ydoc = new Y.Doc();
  const doc = createPageDocument({ ydoc, registry: styledSchemaRegistry });

  // Add a styled richtext block with multiple paragraphs
  const blockId = doc.addNode('root', 'styledRichTextBlock', {});
  const fragment = doc.getRichTextFragment(blockId, 'content');
  if (fragment) {
    const p1 = new Y.XmlElement('paragraph');
    p1.insert(0, [
      new Y.XmlText(
        'This paragraph has proper margins applied via nodeClasses.',
      ),
    ]);
    fragment.insert(0, [p1]);

    const p2 = new Y.XmlElement('paragraph');
    p2.insert(0, [
      new Y.XmlText(
        'The styles are consistent between the static renderer and the inline editor.',
      ),
    ]);
    fragment.insert(1, [p2]);

    const p3 = new Y.XmlElement('paragraph');
    p3.insert(0, [
      new Y.XmlText('Double-click to edit and notice the margins are preserved.'),
    ]);
    fragment.insert(2, [p3]);
  }

  // Add another block
  const block2Id = doc.addNode('root', 'styledRichTextBlock', {});
  const fragment2 = doc.getRichTextFragment(block2Id, 'content');
  if (fragment2) {
    const p1 = new Y.XmlElement('paragraph');
    p1.insert(0, [new Y.XmlText('This is a second content block.')]);
    fragment2.insert(0, [p1]);

    const p2 = new Y.XmlElement('paragraph');
    p2.insert(0, [
      new Y.XmlText('It also uses the same nodeClasses for consistent styling.'),
    ]);
    fragment2.insert(1, [p2]);
  }

  return { ydoc, doc };
}

const { doc: styledDoc } = createStyledRichTextDocument();

// =============================================================================
// Story Wrapper Component
// =============================================================================

function StoryWrapper({
  children,
  showGrid = false,
}: {
  children?: ReactNode;
  showGrid?: boolean;
}) {
  const canvasRef = useRef<InfiniteCanvasRef>(null);
  const setIsCanvasTransforming = useEditorStore(
    (s) => s.setIsCanvasTransforming,
  );

  const handleTransformStart = useCallback(() => {
    setIsCanvasTransforming(true);
  }, [setIsCanvasTransforming]);

  const handleTransformEnd = useCallback(() => {
    setIsCanvasTransforming(false);
  }, [setIsCanvasTransforming]);

  const doc = storyDoc;

  return (
    <EditorProvider
      transformedElementRef={{
        get current() {
          return canvasRef.current?.contentElement ?? null;
        },
      }}
    >
      <EditorVisualOverlay />
      <div style={{ width: '100vw', height: '100vh' }}>
        <InfiniteCanvas
          ref={canvasRef}
          showGrid={showGrid}
          onTransformStart={handleTransformStart}
          onTransformEnd={handleTransformEnd}
        >
          {/* RichText editor overlay - scales with canvas */}
          <RichTextEditorOverlay />

          {/* Event layer - captures double-clicks */}
          <EditorEventLayer canvasRef={canvasRef} doc={doc} />

          {/* Content */}
          <div style={{ padding: 32 }}>
            <EditorIframe id="story-page" style={{ width: 600 }}>
              <div
                style={{
                  padding: 24,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                }}
              >
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
                  Inline RichText Editor Test
                </h2>
                <p style={{ margin: 0, color: '#666', fontSize: 14 }}>
                  Double-click on any text block below to edit inline. Press
                  Escape or click outside to exit.
                </p>
                <PageRenderer doc={doc} registry={storyComponentRegistry} />
              </div>
            </EditorIframe>
          </div>
        </InfiniteCanvas>
        {children}
      </div>
    </EditorProvider>
  );
}

// =============================================================================
// Styled Story Wrapper Component (demonstrates nodeClasses)
// =============================================================================

function StyledStoryWrapper({ children }: { children?: ReactNode }) {
  const canvasRef = useRef<InfiniteCanvasRef>(null);
  const setIsCanvasTransforming = useEditorStore(
    (s) => s.setIsCanvasTransforming,
  );

  const handleTransformStart = useCallback(() => {
    setIsCanvasTransforming(true);
  }, [setIsCanvasTransforming]);

  const handleTransformEnd = useCallback(() => {
    setIsCanvasTransforming(false);
  }, [setIsCanvasTransforming]);

  const doc = styledDoc;

  return (
    <EditorProvider
      transformedElementRef={{
        get current() {
          return canvasRef.current?.contentElement ?? null;
        },
      }}
    >
      <EditorVisualOverlay />
      <div style={{ width: '100vw', height: '100vh' }}>
        <InfiniteCanvas
          ref={canvasRef}
          onTransformStart={handleTransformStart}
          onTransformEnd={handleTransformEnd}
        >
          {/* RichText editor overlay - scales with canvas */}
          <RichTextEditorOverlay />

          {/* Event layer - captures double-clicks */}
          <EditorEventLayer canvasRef={canvasRef} doc={doc} />

          {/* Content */}
          <div style={{ padding: 32 }}>
            <EditorIframe id="styled-story-page" style={{ width: 600 }}>
              <div
                style={{
                  padding: 24,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                }}
              >
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
                  Styled RichText with nodeClasses
                </h2>
                <p style={{ margin: 0, color: '#666', fontSize: 14 }}>
                  This example uses nodeClasses to apply consistent paragraph
                  margins in both the static renderer and the inline editor.
                </p>
                <PageRenderer doc={doc} registry={styledComponentRegistry} />
              </div>
            </EditorIframe>
          </div>
        </InfiniteCanvas>
        {children}
      </div>
    </EditorProvider>
  );
}

// =============================================================================
// Story Meta
// =============================================================================

const meta: Meta = {
  title: 'Editor/InlineRichTextEditor',
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;
type Story = StoryObj;

// =============================================================================
// Stories
// =============================================================================

export const Default: Story = {
  render: () => <StoryWrapper />,
};

export const WithGrid: Story = {
  render: () => <StoryWrapper showGrid />,
};

export const WithInstructions: Story = {
  render: () => (
    <StoryWrapper>
      <div
        style={{
          position: 'fixed',
          top: 16,
          right: 16,
          zIndex: 1000,
          background: 'white',
          padding: 16,
          borderRadius: 8,
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          maxWidth: 280,
          fontSize: 13,
        }}
      >
        <h4 style={{ margin: '0 0 8px 0', fontSize: 14, fontWeight: 600 }}>
          Testing Instructions
        </h4>
        <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.6 }}>
          <li>Double-click a text block to edit</li>
          <li>Type to modify the content</li>
          <li>Press Escape to exit editing</li>
          <li>Click outside the editor to exit</li>
          <li>Zoom with scroll wheel while editing</li>
          <li>Pan by dragging the canvas (outside editor)</li>
          <li>Check that editor stays aligned with content</li>
        </ul>
      </div>
    </StoryWrapper>
  ),
};

export const WithStyledParagraphs: Story = {
  render: () => (
    <StyledStoryWrapper>
      <div
        style={{
          position: 'fixed',
          top: 16,
          right: 16,
          zIndex: 1000,
          background: 'white',
          padding: 16,
          borderRadius: 8,
          boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
          maxWidth: 300,
          fontSize: 13,
        }}
      >
        <h4 style={{ margin: '0 0 8px 0', fontSize: 14, fontWeight: 600 }}>
          nodeClasses Demo
        </h4>
        <p style={{ margin: '0 0 8px 0', color: '#666' }}>
          This example demonstrates the <code>nodeClasses</code> feature which
          applies CSS classes to TipTap nodes.
        </p>
        <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.6 }}>
          <li>Paragraphs have proper margins via CSS class</li>
          <li>Styles are consistent between static render and editor</li>
          <li>Double-click to edit and notice margins are preserved</li>
        </ul>
      </div>
    </StyledStoryWrapper>
  ),
};
