'use client'

import type { ReactNode } from 'react'

import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  type ComponentRegistry,
  type InputPropsForType,
  type PageDocument,
  PageRenderer,
  type SchemaRegistry,
  createPageDocument,
} from '#cms'
import { EditorCanvas, EditorCanvasProvider } from '#editor/canvas'
import { defineComponent, field } from '#schema'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'

import { EditorEventLayer } from '../event-layer/editor-event-layer.js'
import { EditorIframe } from '../iframe/editor-iframe.js'
import { EditorVisualOverlay } from '../overlays/visual-overlay.js'
import { UndoManagerProvider } from '../undo-context.js'
import { editorRichTextActivation } from './editor-richtext-activation.js'
import { RichTextEditorOverlay } from './richtext-overlay.js'
import styles from './richtext-overlay.stories.module.css'

const richTextBlockSchema = defineComponent({
  type: 'richTextBlock',
  props: field.object({
    content: field.richtext({ label: 'Content' }),
  }),
})

// Schema with nodeClasses for styled paragraphs
const styledRichTextBlockSchema = defineComponent({
  type: 'styledRichTextBlock',
  props: field.object({
    content: field.richtext({
      label: 'Content',
      nodeClasses: {
        paragraph: styles['paragraph'],
        heading: styles['heading'],
      },
    }),
  }),
})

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
})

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
  )
}

// Extended registry with richtext component
const storySchemas = {
  richTextBlock: richTextBlockSchema,
} as const

const storyComponents: ComponentRegistry<typeof storySchemas> = {
  richTextBlock: { schema: richTextBlockSchema, component: RichTextBlock },
}

// Styled registry with nodeClasses
const styledSchemas = {
  styledRichTextBlock: styledRichTextBlockSchema,
} as const

const styledComponents: ComponentRegistry<typeof styledSchemas> = {
  styledRichTextBlock: {
    schema: styledRichTextBlockSchema,
    component: RichTextBlock,
  },
}

// Single block component that shows title + heading + description
function SingleBlockRichTextComponent({
  title,
  heading,
  description,
}: {
  title: ReactNode
  heading: ReactNode
  description: ReactNode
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
  )
}

// Single block registry
const singleBlockSchemas = {
  singleBlockRichText: singleBlockSchema,
} as const

const singleBlockComponents: ComponentRegistry<typeof singleBlockSchemas> = {
  singleBlockRichText: {
    schema: singleBlockSchema,
    component: SingleBlockRichTextComponent,
  },
}

function createStoryDoc<
  TRegistry extends SchemaRegistry,
  TType extends keyof TRegistry & string,
>(
  registry: TRegistry,
  type: TType,
  nodes: Partial<InputPropsForType<TRegistry, TType>>[],
) {
  const doc = createPageDocument({ ydoc: new Y.Doc(), registry })
  for (const props of nodes) doc.addNode('root', type, props)
  return doc
}

const storyDoc = createStoryDoc(storySchemas, 'richTextBlock', [
  { content: pm.doc(pm.p('Double-click here to edit this text.')) },
  {
    content: pm.doc(
      pm.p('This is another editable text block.'),
      pm.p('It has multiple paragraphs.'),
    ),
  },
  {},
])

const styledDoc = createStoryDoc(styledSchemas, 'styledRichTextBlock', [
  {
    content: pm.doc(
      pm.p('This paragraph has proper margins applied via nodeClasses.'),
      pm.p(
        'The styles are consistent between the static renderer and the inline editor.',
      ),
      pm.p('Double-click to edit and notice the margins are preserved.'),
    ),
  },
  {
    content: pm.doc(
      pm.p('This is a second content block.'),
      pm.p('It also uses the same nodeClasses for consistent styling.'),
    ),
  },
])

const singleBlockDoc = createStoryDoc(
  singleBlockSchemas,
  'singleBlockRichText',
  [
    {
      title: pm.doc(pm.p('This is a single-block title (paragraph)')),
      heading: pm.doc(pm.h(2, 'This is a single h2 heading')),
      description: pm.doc(
        pm.p('This description allows multiple paragraphs.'),
        pm.p('Press Enter here to create a new paragraph.'),
      ),
    },
    {
      title: pm.doc(pm.p('Another single-block title')),
      heading: pm.doc(pm.h(2, 'Another h2 heading')),
      description: pm.doc(
        pm.p(
          'Edit the fields above - Enter is disabled in title/heading fields.',
        ),
      ),
    },
  ],
)

const undoManagerDoc = new Y.Doc()
const storyUndoManager = new Y.UndoManager(undoManagerDoc.getMap('undo'))

interface StoryShellProps {
  doc: PageDocument<SchemaRegistry>
  registry: ComponentRegistry<SchemaRegistry>
  iframeId: string
  title: string
  intro: string
  panel?: { title: string; maxWidth: number; lead?: ReactNode }
  children?: ReactNode
}

function StoryShell({
  doc,
  registry,
  iframeId,
  title,
  intro,
  panel,
  children,
}: StoryShellProps) {
  return (
    <UndoManagerProvider undoManager={storyUndoManager}>
      <EditorCanvasProvider>
        <EditorVisualOverlay />
        <div style={{ width: '100vw', height: '100vh' }}>
          <EditorCanvas>
            <RichTextEditorOverlay />
            <EditorEventLayer doc={doc} />
            <div style={{ padding: 32 }}>
              <EditorIframe id={iframeId} style={{ width: 600 }}>
                <div
                  style={{
                    padding: 24,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 16,
                  }}
                >
                  <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600 }}>
                    {title}
                  </h2>
                  <p style={{ margin: 0, color: '#666', fontSize: 14 }}>
                    {intro}
                  </p>
                  <PageRenderer
                    doc={doc}
                    registry={registry}
                    richTextActivation={editorRichTextActivation}
                  />
                </div>
              </EditorIframe>
            </div>
          </EditorCanvas>
          {panel ? (
            <InstructionsPanel {...panel}>{children}</InstructionsPanel>
          ) : null}
        </div>
      </EditorCanvasProvider>
    </UndoManagerProvider>
  )
}

function InstructionsPanel({
  title,
  maxWidth,
  lead,
  children,
}: {
  title: string
  maxWidth: number
  lead?: ReactNode
  children: ReactNode
}) {
  return (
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
        maxWidth,
        fontSize: 13,
      }}
    >
      <h4 style={{ margin: '0 0 8px 0', fontSize: 14, fontWeight: 600 }}>
        {title}
      </h4>
      {lead ? (
        <p style={{ margin: '0 0 8px 0', color: '#666' }}>{lead}</p>
      ) : null}
      <ul style={{ margin: 0, paddingLeft: 16, lineHeight: 1.6 }}>
        {children}
      </ul>
    </div>
  )
}

const basicPage = {
  doc: storyDoc,
  registry: storyComponents,
  iframeId: 'story-page',
  title: 'Inline RichText Editor Test',
  intro:
    'Double-click on any text block below to edit inline. Press Escape or click outside to exit.',
}

const styledPage = {
  doc: styledDoc,
  registry: styledComponents,
  iframeId: 'styled-story-page',
  title: 'Styled RichText with nodeClasses',
  intro:
    'This example uses nodeClasses to apply consistent paragraph margins in both the static renderer and the inline editor.',
  panel: {
    title: 'nodeClasses Demo',
    maxWidth: 300,
    lead: (
      <>
        This example demonstrates the <code>nodeClasses</code> feature which
        applies CSS classes to TipTap nodes.
      </>
    ),
  },
}

const singleBlockPage = {
  doc: singleBlockDoc,
  registry: singleBlockComponents,
  iframeId: 'singleblock-story-page',
  title: 'Single Block Mode',
  intro:
    'The title field uses singleBlock mode - Enter key is disabled. The description field allows multiple paragraphs.',
  panel: {
    title: 'Single Block Mode',
    maxWidth: 320,
    lead: (
      <>
        This example demonstrates <code>singleBlock</code> configuration
        options.
      </>
    ),
  },
}

const meta = preview.meta({
  title: 'Editor/RichText',
  parameters: {
    layout: 'fullscreen',
  },
})

export const Default = meta.story({
  render: () => <StoryShell {...basicPage} />,
})

export const WithInstructions = meta.story({
  render: () => (
    <StoryShell
      {...basicPage}
      panel={{ title: 'Testing Instructions', maxWidth: 280 }}
    >
      <li>Double-click a text block to edit</li>
      <li>Type to modify the content</li>
      <li>Press Escape to exit editing</li>
      <li>Click outside the editor to exit</li>
      <li>Zoom with scroll wheel while editing</li>
      <li>Pan by dragging the canvas (outside editor)</li>
      <li>Check that editor stays aligned with content</li>
    </StoryShell>
  ),
})

export const WithStyledParagraphs = meta.story({
  render: () => (
    <StoryShell {...styledPage}>
      <li>Paragraphs have proper margins via CSS class</li>
      <li>Styles are consistent between static render and editor</li>
      <li>Double-click to edit and notice margins are preserved</li>
    </StoryShell>
  ),
})

export const WithSingleBlockMode = meta.story({
  render: () => (
    <StoryShell {...singleBlockPage}>
      <li>
        <strong>Title:</strong> {`{ tag: 'paragraph' }`} (one paragraph)
      </li>
      <li>
        <strong>Heading:</strong> {`{ tag: 'heading', level: 2 }`} (single h2)
      </li>
      <li>
        <strong>Description:</strong> normal multi-paragraph
      </li>
    </StoryShell>
  ),
})
