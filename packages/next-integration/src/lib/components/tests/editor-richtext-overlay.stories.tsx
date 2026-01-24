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
import { defineComponent, field, type ProseMirrorJSON } from '@/lib/schema/cms';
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

// Schema with singleBlock for single-line editing
const singleBlockSchema = defineComponent({
  type: 'singleBlockRichText',
  props: field.object({
    title: field.richtext({
      label: 'Title',
      singleBlock: { tag: 'paragraph' }, // Single paragraph, no Enter
    }),
    heading: field.richtext({
      label: 'Heading',
      singleBlock: { tag: 'heading' }, // Single heading
    }),
    description: field.richtext({
      label: 'Description',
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

// Single block component that shows title + heading + description
function SingleBlockRichTextComponent({
  title,
  heading,
  description,
}: {
  title: ReactNode;
  heading: ReactNode;
  description: ReactNode;
}) {
  return (
    <div
      style={{
        padding: '16px',
        border: '1px solid #e5e7eb',
        borderRadius: '8px',
        background: '#fff',
      }}
    >
      <div
        style={{
          fontSize: '16px',
          marginBottom: '8px',
        }}
      >
        {title}
      </div>
      <div
        style={{
          marginBottom: '8px',
        }}
      >
        {heading}
      </div>
      <div style={{ color: '#666' }}>{description}</div>
    </div>
  );
}

// Single block registry
const singleBlockSchemaRegistry = {
  ...schemaRegistry,
  singleBlockRichText: singleBlockSchema,
} as const;

const singleBlockComponentRegistry = {
  ...componentRegistry,
  singleBlockRichText: {
    schema: singleBlockSchema,
    component: SingleBlockRichTextComponent,
  },
} as const;

// =============================================================================
// Helper: ProseMirror JSON builders
// =============================================================================

const pm = {
  doc: (...content: ProseMirrorJSON[]): ProseMirrorJSON => ({
    type: 'doc',
    content,
  }),
  p: (text: string): ProseMirrorJSON => ({
    type: 'paragraph',
    content: text ? [{ type: 'text', text }] : [],
  }),
  h: (level: number, text: string): ProseMirrorJSON => ({
    type: 'heading',
    attrs: { level },
    content: [{ type: 'text', text }],
  }),
};

// =============================================================================
// Helper: Create document with RichText content
// =============================================================================

function createRichTextDocument() {
  const ydoc = new Y.Doc();
  const doc = createPageDocument({ ydoc, registry: storySchemaRegistry });

  // Add richtext blocks using ProseMirror JSON
  doc.addNode('root', 'richTextBlock', {
    content: pm.doc(pm.p('Double-click here to edit this text.')),
  });

  doc.addNode('root', 'richTextBlock', {
    content: pm.doc(
      pm.p('This is another editable text block.'),
      pm.p('It has multiple paragraphs.'),
    ),
  });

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

  doc.addNode('root', 'styledRichTextBlock', {
    content: pm.doc(
      pm.p('This paragraph has proper margins applied via nodeClasses.'),
      pm.p(
        'The styles are consistent between the static renderer and the inline editor.',
      ),
      pm.p('Double-click to edit and notice the margins are preserved.'),
    ),
  });

  doc.addNode('root', 'styledRichTextBlock', {
    content: pm.doc(
      pm.p('This is a second content block.'),
      pm.p('It also uses the same nodeClasses for consistent styling.'),
    ),
  });

  return { ydoc, doc };
}

const { doc: styledDoc } = createStyledRichTextDocument();

// =============================================================================
// Helper: Create document with singleBlock content
// =============================================================================

function createSingleBlockDocument() {
  const ydoc = new Y.Doc();
  const doc = createPageDocument({ ydoc, registry: singleBlockSchemaRegistry });

  doc.addNode('root', 'singleBlockRichText', {
    title: pm.doc(pm.p('This is a single-block title (paragraph)')),
    heading: pm.doc(pm.h(2, 'This is a single h2 heading')),
    description: pm.doc(
      pm.p('This description allows multiple paragraphs.'),
      pm.p('Press Enter here to create a new paragraph.'),
    ),
  });

  doc.addNode('root', 'singleBlockRichText', {
    title: pm.doc(pm.p('Another single-block title')),
    heading: pm.doc(pm.h(2, 'Another h2 heading')),
    description: pm.doc(
      pm.p(
        'Edit the fields above - Enter is disabled in title/heading fields.',
      ),
    ),
  });

  return { ydoc, doc };
}

const { doc: singleBlockDoc } = createSingleBlockDocument();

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
// Single Block Story Wrapper Component (demonstrates singleBlock mode)
// =============================================================================

function SingleBlockStoryWrapper({ children }: { children?: ReactNode }) {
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

  const doc = singleBlockDoc;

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
            <EditorIframe id="singleblock-story-page" style={{ width: 600 }}>
              <div
                style={{
                  padding: 24,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 16,
                }}
              >
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
                  Single Block Mode
                </h2>
                <p style={{ margin: 0, color: '#666', fontSize: 14 }}>
                  The title field uses singleBlock mode - Enter key is disabled.
                  The description field allows multiple paragraphs.
                </p>
                <PageRenderer
                  doc={doc}
                  registry={singleBlockComponentRegistry}
                />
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

export const WithSingleBlockMode: Story = {
  render: () => (
    <SingleBlockStoryWrapper>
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
          maxWidth: 320,
          fontSize: 13,
        }}
      >
        <h4 style={{ margin: '0 0 8px 0', fontSize: 14, fontWeight: 600 }}>
          Single Block Mode
        </h4>
        <p style={{ margin: '0 0 8px 0', color: '#666' }}>
          This example demonstrates <code>singleBlock</code> configuration
          options.
        </p>
        <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.6 }}>
          <li>
            <strong>Title:</strong> {`{ tag: 'paragraph' }`} (one paragraph)
          </li>
          <li>
            <strong>Heading:</strong> {`{ tag: 'heading', level: 2 }`} (single
            h2)
          </li>
          <li>
            <strong>Description:</strong> normal multi-paragraph
          </li>
        </ul>
      </div>
    </SingleBlockStoryWrapper>
  ),
};
