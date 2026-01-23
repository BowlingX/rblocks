import type { IChangeEvent } from '@rjsf/core';
import type { RJSFSchema } from '@rjsf/utils';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { File06 } from '@untitledui/icons/File06';
import { Folder } from '@untitledui/icons/Folder';
import { X } from '@untitledui/icons/X';
import { useMemo, useState } from 'react';
import { fn } from 'storybook/test';
import * as Y from 'yjs';
import {
  createPageDocument,
  type NodeData,
  type PageDocument,
} from '@/lib/cms/document';
import { defineComponent, field } from '@/lib/schema/cms';
import { Button } from '../../button';
import JsonForm from '../../form/json-form/json-form';
import IconButton from '../../icon-button';
import { Tree } from '../../tree';
import {
  createPageDocumentDataSource,
  type PageDocumentTreeNode,
} from '../../tree/adapters';
import { Avatar } from '../avatar';
import { FloatingBottomBar } from '../floating-bottom-bar';
import { Menubar } from '../menubar';
import { ResizableSidebar } from '../resizable-sidebar';
import { Tabs } from '../tabs';
import { Topbar } from '../topbar';
import EditorLayout from './editor-layout';

// ============================================================================
// Tree Setup
// ============================================================================

const sectionSchema = defineComponent({
  type: 'section',
  props: field.object({
    name: field.string({ label: 'Name' }),
  }),
});

const componentSchema = defineComponent({
  type: 'component',
  props: field.object({
    name: field.string({ label: 'Name' }),
    componentType: field.string({ label: 'Type' }),
  }),
});

const storyRegistry = {
  section: sectionSchema,
  component: componentSchema,
} as const;

type StoryRegistry = typeof storyRegistry;

function createEditorDoc(): PageDocument<StoryRegistry> {
  const ydoc = new Y.Doc();
  const doc = createPageDocument({ ydoc, registry: storyRegistry });

  ydoc.transact(() => {
    const headerId = doc.addNode('root', 'section', { name: 'Header' });
    doc.addNode(headerId, 'component', {
      name: 'Logo',
      componentType: 'image',
    });
    doc.addNode(headerId, 'component', {
      name: 'Navigation',
      componentType: 'nav',
    });

    const heroId = doc.addNode('root', 'section', { name: 'Hero' });
    doc.addNode(heroId, 'component', {
      name: 'Headline',
      componentType: 'text',
    });
    doc.addNode(heroId, 'component', {
      name: 'Subheadline',
      componentType: 'text',
    });
    doc.addNode(heroId, 'component', {
      name: 'CTA Button',
      componentType: 'button',
    });

    const featuresId = doc.addNode('root', 'section', { name: 'Features' });
    doc.addNode(featuresId, 'component', {
      name: 'Feature 1',
      componentType: 'card',
    });
    doc.addNode(featuresId, 'component', {
      name: 'Feature 2',
      componentType: 'card',
    });
    doc.addNode(featuresId, 'component', {
      name: 'Feature 3',
      componentType: 'card',
    });

    doc.addNode('root', 'section', { name: 'Testimonials' });
    doc.addNode('root', 'section', { name: 'Footer' });
  });

  return doc;
}

function getNodeLabelFromData(node: NodeData): string {
  if (node.type === '$slot') return '';
  return (node.props?.name as string) || node.type;
}

function getNodeLabel(node: PageDocumentTreeNode): string {
  return getNodeLabelFromData(node.data);
}

function getNodeIconFromData(node: NodeData) {
  if (node.type === 'section') {
    return <Folder />;
  }
  return <File06 />;
}

function getNodeIcon(node: PageDocumentTreeNode) {
  return getNodeIconFromData(node.data);
}

// ============================================================================
// JsonForm Schema
// ============================================================================

const heroSchema: RJSFSchema = {
  type: 'object',
  properties: {
    headline: {
      type: 'string',
      title: 'Headline',
      default: 'Welcome to our site',
    },
    subheadline: {
      type: 'string',
      title: 'Subheadline',
      default: 'The best solution for your needs',
    },
    ctaText: {
      type: 'string',
      title: 'CTA Text',
      default: 'Get Started',
    },
    alignment: {
      type: 'string',
      title: 'Alignment',
      enum: ['left', 'center', 'right'],
      default: 'center',
    },
    backgroundColor: {
      type: 'string',
      title: 'Background',
      enum: ['white', 'gray', 'gradient', 'image'],
      default: 'gradient',
    },
  },
};

// Complex schema for component properties with nested structures
const complexComponentSchema: RJSFSchema = {
  type: 'object',
  properties: {
    // Root-level primitives
    name: {
      type: 'string',
      title: 'Component Name',
    },
    visible: {
      type: 'boolean',
      title: 'Visible',
    },
    // Nested object
    content: {
      type: 'object',
      title: 'Content',
      properties: {
        headline: {
          type: 'string',
          title: 'Headline',
        },
        subheadline: {
          type: 'string',
          title: 'Subheadline',
        },
        // Deeply nested object
        cta: {
          type: 'object',
          title: 'Call to Action',
          properties: {
            text: {
              type: 'string',
              title: 'Button Text',
            },
            url: {
              type: 'string',
              title: 'URL',
            },
            style: {
              type: 'string',
              title: 'Style',
              oneOf: [
                { const: 'primary', title: 'Primary' },
                { const: 'secondary', title: 'Secondary' },
                { const: 'outline', title: 'Outline' },
              ],
            },
          },
        },
      },
    },
    // Array of items with nested objects
    features: {
      type: 'array',
      title: 'Features',
      description: 'List of features to display',
      items: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            title: 'Title',
          },
          description: {
            type: 'string',
            title: 'Description',
          },
          icon: {
            type: 'string',
            title: 'Icon',
            oneOf: [
              { const: 'star', title: 'Star' },
              { const: 'heart', title: 'Heart' },
              { const: 'check', title: 'Check' },
              { const: 'bolt', title: 'Bolt' },
            ],
          },
          // Nested object in array item
          styling: {
            type: 'object',
            title: 'Styling',
            properties: {
              color: {
                type: 'string',
                title: 'Color',
                oneOf: [
                  { const: 'default', title: 'Default' },
                  { const: 'accent', title: 'Accent' },
                  { const: 'muted', title: 'Muted' },
                ],
              },
              size: {
                type: 'string',
                title: 'Size',
                oneOf: [
                  { const: 'sm', title: 'Small' },
                  { const: 'md', title: 'Medium' },
                  { const: 'lg', title: 'Large' },
                ],
              },
            },
          },
        },
        required: ['title'],
      },
    },
    // Another nested object
    styling: {
      type: 'object',
      title: 'Styling',
      properties: {
        backgroundColor: {
          type: 'string',
          title: 'Background',
          oneOf: [
            { const: 'white', title: 'White' },
            { const: 'gray', title: 'Gray' },
            { const: 'dark', title: 'Dark' },
            { const: 'gradient', title: 'Gradient' },
          ],
        },
        padding: {
          type: 'string',
          title: 'Padding',
          oneOf: [
            { const: 'none', title: 'None' },
            { const: 'sm', title: 'Small' },
            { const: 'md', title: 'Medium' },
            { const: 'lg', title: 'Large' },
          ],
        },
        // Nested spacing object
        spacing: {
          type: 'object',
          title: 'Spacing',
          properties: {
            top: {
              type: 'integer',
              title: 'Top',
              minimum: 0,
              maximum: 200,
            },
            bottom: {
              type: 'integer',
              title: 'Bottom',
              minimum: 0,
              maximum: 200,
            },
          },
        },
      },
    },
    // Simple array
    tags: {
      type: 'array',
      title: 'Tags',
      items: {
        type: 'string',
        title: 'Tag',
      },
    },
  },
  required: ['name'],
};

const complexComponentData = {
  name: 'Hero Section',
  visible: true,
  content: {
    headline: 'Welcome to our platform',
    subheadline: 'The best solution for your needs',
    cta: {
      text: 'Get Started',
      url: '/signup',
      style: 'primary',
    },
  },
  features: [
    {
      title: 'Fast',
      description: 'Lightning fast performance',
      icon: 'bolt',
      styling: {
        color: 'accent',
        size: 'md',
      },
    },
    {
      title: 'Secure',
      description: 'Enterprise-grade security',
      icon: 'check',
      styling: {
        color: 'default',
        size: 'md',
      },
    },
  ],
  styling: {
    backgroundColor: 'gradient',
    padding: 'lg',
    spacing: {
      top: 64,
      bottom: 64,
    },
  },
  tags: ['hero', 'landing', 'featured'],
};

// ============================================================================
// Story Setup
// ============================================================================

const meta: Meta<typeof EditorLayout> = {
  title: 'UI/Layout/EditorLayout',
  component: EditorLayout,
  parameters: {
    layout: 'fullscreen',
  },
};

export default meta;

type Story = StoryObj<typeof EditorLayout>;

const handleClick = fn();

const defaultMenus = [
  {
    label: 'File',
    items: [
      { label: 'New', shortcut: '⌘N', onClick: handleClick },
      { label: 'Open', shortcut: '⌘O', onClick: handleClick },
      { label: 'Save', shortcut: '⌘S', onClick: handleClick },
    ],
  },
  {
    label: 'Edit',
    items: [
      { label: 'Undo', shortcut: '⌘Z', onClick: handleClick },
      { label: 'Redo', shortcut: '⇧⌘Z', onClick: handleClick },
      { label: 'Cut', shortcut: '⌘X', separator: true, onClick: handleClick },
      { label: 'Copy', shortcut: '⌘C', onClick: handleClick },
      { label: 'Paste', shortcut: '⌘V', onClick: handleClick },
    ],
  },
  {
    label: 'View',
    items: [
      { label: 'Preview', shortcut: '⌘P', onClick: handleClick },
      { label: 'Toggle Sidebar', shortcut: '⌘\\', onClick: handleClick },
    ],
  },
];

const SampleCanvas = () => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100%',
      color: 'var(--blocks-color-gray-400)',
      fontSize: '0.875rem',
    }}
  >
    Canvas Area
  </div>
);

/**
 * Default layout with minimal content
 */
export const Default: Story = {
  args: {
    topbar: (
      <Topbar
        menubar={
          <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>Blocks</span>
        }
        trailing={<Avatar fallback="JD" size="sm" />}
      />
    ),
    children: <SampleCanvas />,
  },
};

/**
 * Full features editor layout with Tree and JsonForm components.
 * - Left sidebar: Tree component showing page structure
 * - Right sidebar: JsonForm for property editing
 * - Double-click resize handles to expand to max width
 */
export const FullFeatures: Story = {
  render: function FullFeaturesStory() {
    const doc = useMemo(() => createEditorDoc(), []);
    const dataSource = useMemo(() => createPageDocumentDataSource(doc), [doc]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [theme, setTheme] = useState<'light' | 'dark'>('light');
    const [aiActive, setAiActive] = useState(false);
    const [leftCollapsed, setLeftCollapsed] = useState(false);
    const [rightCollapsed, setRightCollapsed] = useState(false);
    const [formData, setFormData] = useState({
      headline: 'Welcome to our site',
      subheadline: 'The best solution for your needs',
      ctaText: 'Get Started',
      alignment: 'center',
      backgroundColor: 'gradient',
    });

    // Get all section IDs to expand by default
    const allSectionIds = useMemo(() => {
      const ids: string[] = [];
      const children = doc.getChildren('root');
      for (const childId of children) {
        const node = doc.getNode(childId);
        if (node?.type === 'section') {
          ids.push(childId);
        }
      }
      return ids;
    }, [doc]);

    return (
      <EditorLayout
        topbar={
          <Topbar
            menubar={<Menubar menus={defaultMenus} />}
            actions={
              <>
                <Button size="sm" variant="ghost">
                  Preview
                </Button>
                <Button size="sm" variant="primary">
                  Publish
                </Button>
              </>
            }
            trailing={
              <Avatar
                src="https://i.pravatar.cc/150?u=editor"
                alt="John Doe"
                size="sm"
              />
            }
          />
        }
        leftSidebar={
          <ResizableSidebar
            position="left"
            minWidth={280}
            defaultWidth={280}
            maxWidth={400}
            collapsed={leftCollapsed}
            onCollapsedChange={setLeftCollapsed}
            header="Structure"
            headerSuffix={
              <IconButton
                size="sm"
                variant="ghost"
                aria-label="Close sidebar"
                onClick={() => setLeftCollapsed(true)}
              >
                <X />
              </IconButton>
            }
          >
            <Tabs
              tabs={[
                {
                  value: 'layers',
                  label: 'Layers',
                  content: (
                    <div style={{ height: 'calc(100vh - 200px)' }}>
                      <Tree
                        dataSource={dataSource}
                        getNodeLabel={getNodeLabel}
                        getNodeIcon={getNodeIcon}
                        selectedId={selectedId}
                        onSelectChange={setSelectedId}
                        defaultExpandedIds={allSectionIds}
                      />
                    </div>
                  ),
                },
                {
                  value: 'components',
                  label: 'Components',
                  content: (
                    <div style={{ padding: '0.5rem', fontSize: '0.75rem' }}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: '0.5rem',
                        }}
                      >
                        {[
                          'Text',
                          'Image',
                          'Button',
                          'Card',
                          'Form',
                          'Video',
                        ].map((comp) => (
                          <div
                            key={comp}
                            style={{
                              padding: '1rem',
                              border: '1px dashed var(--blocks-color-gray-300)',
                              borderRadius: '0.25rem',
                              textAlign: 'center',
                              cursor: 'grab',
                            }}
                          >
                            {comp}
                          </div>
                        ))}
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </ResizableSidebar>
        }
        rightSidebar={
          <ResizableSidebar
            position="right"
            defaultWidth={300}
            maxWidth={450}
            collapsed={rightCollapsed}
            onCollapsedChange={setRightCollapsed}
            header="Properties"
            headerSuffix={
              <IconButton
                size="sm"
                variant="ghost"
                aria-label="Close sidebar"
                onClick={() => setRightCollapsed(true)}
              >
                <X />
              </IconButton>
            }
          >
            <JsonForm
              schema={heroSchema}
              formData={formData}
              onChange={(data: IChangeEvent) => setFormData(data.formData)}
            />
          </ResizableSidebar>
        }
        bottomBar={
          <FloatingBottomBar
            zoom={100}
            theme={theme}
            onThemeChange={setTheme}
            aiActive={aiActive}
            onAIClick={() => setAiActive(!aiActive)}
          />
        }
      >
        <SampleCanvas />
      </EditorLayout>
    );
  },
};

/**
 * Full features editor with complex nested form.
 * Tests the JsonForm with:
 * - Nested objects (content, styling)
 * - Deeply nested objects (cta, spacing)
 * - Arrays of objects with nested objects (features)
 * - Simple arrays (tags)
 */
export const ComplexNestedForm: Story = {
  render: function ComplexNestedFormStory() {
    const doc = useMemo(() => createEditorDoc(), []);
    const dataSource = useMemo(() => createPageDocumentDataSource(doc), [doc]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [theme, setTheme] = useState<'light' | 'dark'>('light');
    const [aiActive, setAiActive] = useState(false);
    const [leftCollapsed, setLeftCollapsed] = useState(false);
    const [rightCollapsed, setRightCollapsed] = useState(false);
    const [formData, setFormData] = useState(complexComponentData);

    // Get all section IDs to expand by default
    const allSectionIds = useMemo(() => {
      const ids: string[] = [];
      const children = doc.getChildren('root');
      for (const childId of children) {
        const node = doc.getNode(childId);
        if (node?.type === 'section') {
          ids.push(childId);
        }
      }
      return ids;
    }, [doc]);

    return (
      <EditorLayout
        topbar={
          <Topbar
            menubar={<Menubar menus={defaultMenus} />}
            actions={
              <>
                <Button size="sm" variant="ghost">
                  Preview
                </Button>
                <Button size="sm" variant="primary">
                  Publish
                </Button>
              </>
            }
            trailing={
              <Avatar
                src="https://i.pravatar.cc/150?u=editor"
                alt="John Doe"
                size="sm"
              />
            }
          />
        }
        leftSidebar={
          <ResizableSidebar
            position="left"
            minWidth={280}
            defaultWidth={280}
            maxWidth={400}
            collapsed={leftCollapsed}
            onCollapsedChange={setLeftCollapsed}
            header="Structure"
            headerSuffix={
              <IconButton
                size="sm"
                variant="ghost"
                aria-label="Close sidebar"
                onClick={() => setLeftCollapsed(true)}
              >
                <X />
              </IconButton>
            }
          >
            <Tabs
              tabs={[
                {
                  value: 'layers',
                  label: 'Layers',
                  content: (
                    <div style={{ height: 'calc(100vh - 200px)' }}>
                      <Tree
                        dataSource={dataSource}
                        getNodeLabel={getNodeLabel}
                        getNodeIcon={getNodeIcon}
                        selectedId={selectedId}
                        onSelectChange={setSelectedId}
                        defaultExpandedIds={allSectionIds}
                      />
                    </div>
                  ),
                },
                {
                  value: 'components',
                  label: 'Components',
                  content: (
                    <div style={{ padding: '0.5rem', fontSize: '0.75rem' }}>
                      <div
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 1fr',
                          gap: '0.5rem',
                        }}
                      >
                        {[
                          'Text',
                          'Image',
                          'Button',
                          'Card',
                          'Form',
                          'Video',
                        ].map((comp) => (
                          <div
                            key={comp}
                            style={{
                              padding: '1rem',
                              border: '1px dashed var(--blocks-color-gray-300)',
                              borderRadius: '0.25rem',
                              textAlign: 'center',
                              cursor: 'grab',
                            }}
                          >
                            {comp}
                          </div>
                        ))}
                      </div>
                    </div>
                  ),
                },
              ]}
            />
          </ResizableSidebar>
        }
        rightSidebar={
          <ResizableSidebar
            position="right"
            defaultWidth={320}
            maxWidth={500}
            collapsed={rightCollapsed}
            onCollapsedChange={setRightCollapsed}
            header="Properties"
            headerSuffix={
              <IconButton
                size="sm"
                variant="ghost"
                aria-label="Close sidebar"
                onClick={() => setRightCollapsed(true)}
              >
                <X />
              </IconButton>
            }
          >
            <JsonForm
              schema={complexComponentSchema}
              formData={formData}
              onChange={(data: IChangeEvent) => setFormData(data.formData)}
            />
          </ResizableSidebar>
        }
        bottomBar={
          <FloatingBottomBar
            zoom={100}
            theme={theme}
            onThemeChange={setTheme}
            aiActive={aiActive}
            onAIClick={() => setAiActive(!aiActive)}
          />
        }
      >
        <SampleCanvas />
      </EditorLayout>
    );
  },
};

/**
 * Mobile-friendly layout (sidebars closed)
 */
export const MobileView: Story = {
  args: {
    topbar: (
      <Topbar
        menubar={<Menubar menus={defaultMenus.slice(0, 1)} />}
        trailing={<Avatar fallback="JD" size="sm" />}
      />
    ),
    bottomBar: <FloatingBottomBar zoom={100} theme="light" />,
    children: <SampleCanvas />,
  },
};
