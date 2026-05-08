// fallow-ignore-file code-duplication
// story demo menus kept inline for readability

import { useMemo, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { File, Folder, X } from 'lucide-react'
import { fn } from 'storybook/test'
import * as Y from 'yjs'

import {
  NODE_TYPE_SLOT,
  type NodeData,
  type PageDocument,
  createPageDocument,
} from '#cms'
import {
  componentSchemaToFormSchemaProps,
  defineComponent,
  field,
} from '#schema'
import { Button } from '#ui/button'
import { JsonForm } from '#ui/form/json-form'
import { IconButton } from '#ui/icon-button'
import { Avatar } from '#ui/layout/avatar'
import { FloatingBottomBar } from '#ui/layout/floating-bottom-bar'
import { Menubar } from '#ui/layout/menubar'
import { ResizableSidebar } from '#ui/layout/resizable-sidebar'
import { Tabs } from '#ui/layout/tabs'
import { Topbar } from '#ui/layout/topbar'
import { Tree } from '#ui/tree'
import {
  type PageDocumentTreeNode,
  createPageDocumentDataSource,
} from '#ui/tree/adapters'

import { EditorLayout } from './editor-layout.js'

const sectionSchema = defineComponent({
  type: 'section',
  props: field.object({
    name: field.string({ label: 'Name' }),
  }),
})

const componentSchema = defineComponent({
  type: 'component',
  props: field.object({
    name: field.string({ label: 'Name' }),
    componentType: field.string({ label: 'Type' }),
  }),
})

const storyRegistry = {
  section: sectionSchema,
  component: componentSchema,
} as const

type StoryRegistry = typeof storyRegistry

function createEditorDoc(): PageDocument<StoryRegistry> {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })

  ydoc.transact(() => {
    const headerId = doc.addNode('root', 'section', { name: 'Header' })
    doc.addNode(headerId, 'component', {
      name: 'Logo',
      componentType: 'image',
    })
    doc.addNode(headerId, 'component', {
      name: 'Navigation',
      componentType: 'nav',
    })

    const heroId = doc.addNode('root', 'section', { name: 'Hero' })
    doc.addNode(heroId, 'component', {
      name: 'Headline',
      componentType: 'text',
    })
    doc.addNode(heroId, 'component', {
      name: 'Subheadline',
      componentType: 'text',
    })
    doc.addNode(heroId, 'component', {
      name: 'CTA Button',
      componentType: 'button',
    })

    const featuresId = doc.addNode('root', 'section', { name: 'Features' })
    doc.addNode(featuresId, 'component', {
      name: 'Feature 1',
      componentType: 'card',
    })
    doc.addNode(featuresId, 'component', {
      name: 'Feature 2',
      componentType: 'card',
    })
    doc.addNode(featuresId, 'component', {
      name: 'Feature 3',
      componentType: 'card',
    })

    doc.addNode('root', 'section', { name: 'Testimonials' })
    doc.addNode('root', 'section', { name: 'Footer' })
  })

  return doc
}

function getNodeLabelFromData(node: NodeData): string {
  if (node.type === NODE_TYPE_SLOT) return ''
  return (node.props?.['name'] as string) || node.type
}

function getNodeLabel(node: PageDocumentTreeNode): string {
  return getNodeLabelFromData(node.data)
}

function getNodeIconFromData(node: NodeData) {
  if (node.type === 'section') {
    return <Folder />
  }
  return <File />
}

function getNodeIcon(node: PageDocumentTreeNode) {
  return getNodeIconFromData(node.data)
}

const heroForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'hero',
    props: field.object({
      headline: field.string({ label: 'Headline' }),
      subheadline: field.string({ label: 'Subheadline' }),
      ctaText: field.string({ label: 'CTA Text' }),
      alignment: field.enum({
        label: 'Alignment',
        options: [
          { value: 'left', label: 'Left' },
          { value: 'center', label: 'Center' },
          { value: 'right', label: 'Right' },
        ],
      }),
      backgroundColor: field.enum({
        label: 'Background',
        options: [
          { value: 'white', label: 'White' },
          { value: 'gray', label: 'Gray' },
          { value: 'gradient', label: 'Gradient' },
          { value: 'image', label: 'Image' },
        ],
      }),
    }),
  }),
)

const ctaStyleField = field.enum({
  label: 'Style',
  options: [
    { value: 'primary', label: 'Primary' },
    { value: 'secondary', label: 'Secondary' },
    { value: 'outline', label: 'Outline' },
  ],
})

const iconField = field.enum({
  label: 'Icon',
  options: [
    { value: 'star', label: 'Star' },
    { value: 'heart', label: 'Heart' },
    { value: 'check', label: 'Check' },
    { value: 'bolt', label: 'Bolt' },
  ],
})

const colorField = field.enum({
  label: 'Color',
  options: [
    { value: 'default', label: 'Default' },
    { value: 'accent', label: 'Accent' },
    { value: 'muted', label: 'Muted' },
  ],
})

const sizeField = field.enum({
  label: 'Size',
  options: [
    { value: 'sm', label: 'Small' },
    { value: 'md', label: 'Medium' },
    { value: 'lg', label: 'Large' },
  ],
})

const backgroundField = field.enum({
  label: 'Background',
  options: [
    { value: 'white', label: 'White' },
    { value: 'gray', label: 'Gray' },
    { value: 'dark', label: 'Dark' },
    { value: 'gradient', label: 'Gradient' },
  ],
})

const paddingField = field.enum({
  label: 'Padding',
  options: [
    { value: 'none', label: 'None' },
    { value: 'sm', label: 'Small' },
    { value: 'md', label: 'Medium' },
    { value: 'lg', label: 'Large' },
  ],
})

const complexComponentForm = componentSchemaToFormSchemaProps(
  defineComponent({
    type: 'complex-component',
    props: field.object({
      name: field.string({ label: 'Component Name' }),
      visible: field.boolean({ label: 'Visible' }),
      content: field.object(
        {
          headline: field.string({ label: 'Headline' }),
          subheadline: field.string({ label: 'Subheadline' }),
          cta: field.object(
            {
              text: field.string({ label: 'Button Text' }),
              url: field.string({ label: 'URL' }),
              style: ctaStyleField,
            },
            { label: 'Call to Action' },
          ),
        },
        { label: 'Content' },
      ),
      features: field.array(
        field.object({
          title: field.string({ label: 'Title' }),
          description: field.string({ label: 'Description' }).optional(),
          icon: iconField.optional(),
          styling: field
            .object(
              {
                color: colorField,
                size: sizeField,
              },
              { label: 'Styling' },
            )
            .optional(),
        }),
        { label: 'Features', description: 'List of features to display' },
      ),
      styling: field.object(
        {
          backgroundColor: backgroundField,
          padding: paddingField,
          spacing: field.object(
            {
              top: field.number({ label: 'Top' }),
              bottom: field.number({ label: 'Bottom' }),
            },
            { label: 'Spacing' },
          ),
        },
        { label: 'Styling' },
      ),
      tags: field.array(field.string({ label: 'Tag' }), { label: 'Tags' }),
    }),
  }),
)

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
}

const meta: Meta<typeof EditorLayout.Root> = {
  title: 'UI/Layout/EditorLayout',
  component: EditorLayout.Root,
  parameters: {
    layout: 'fullscreen',
  },
}

export default meta

type Story = StoryObj<typeof EditorLayout.Root>

const handleClick = fn()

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
]

const SampleCanvas = () => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      height: '100%',
      color: 'var(--blocks-muted-foreground)',
      fontSize: '0.875rem',
    }}
  >
    Canvas Area
  </div>
)

/**
 * Default layout with minimal content
 */
export const Default: Story = {
  render: () => (
    <EditorLayout.Root>
      <Topbar
        menubar={
          <span style={{ fontSize: '0.875rem', fontWeight: 500 }}>Blocks</span>
        }
        trailing={<Avatar fallback="JD" size="sm" />}
      />
      <EditorLayout.Main>
        <SampleCanvas />
      </EditorLayout.Main>
    </EditorLayout.Root>
  ),
}

/**
 * Full features editor layout with Tree and JsonForm components.
 * - Left sidebar: Tree component showing page structure
 * - Right sidebar: JsonForm for property editing
 * - Double-click resize handles to expand to max width
 */
export const FullFeatures: Story = {
  render: function FullFeaturesStory() {
    const doc = useMemo(() => createEditorDoc(), [])
    const dataSource = useMemo(() => createPageDocumentDataSource(doc), [doc])
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [darkMode, setDarkMode] = useState(false)
    const [leftCollapsed, setLeftCollapsed] = useState(false)
    const [rightCollapsed, setRightCollapsed] = useState(false)
    const [formData, setFormData] = useState({
      headline: 'Welcome to our site',
      subheadline: 'The best solution for your needs',
      ctaText: 'Get Started',
      alignment: 'center',
      backgroundColor: 'gradient',
    })

    // Get all section IDs to expand by default
    const allSectionIds = useMemo(() => {
      const ids: string[] = []
      const children = doc.getChildren('root')
      for (const childId of children) {
        const node = doc.getNode(childId)
        if (node?.type === 'section') {
          ids.push(childId)
        }
      }
      return ids
    }, [doc])

    return (
      <EditorLayout.Root>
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
        <ResizableSidebar
          position="left"
          minWidth={280}
          defaultWidth={280}
          maxWidth={400}
          collapsed={leftCollapsed}
          onCollapsedChange={setLeftCollapsed}
          header="Structure"
          title="Structure"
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
          <Tabs.Root>
            <Tabs.Item value="layers" label="Layers">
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
            </Tabs.Item>
            <Tabs.Item value="components" label="Components">
              <div style={{ padding: '0.5rem', fontSize: '0.75rem' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '0.5rem',
                  }}
                >
                  {['Text', 'Image', 'Button', 'Card', 'Form', 'Video'].map(
                    (comp) => (
                      <div
                        key={comp}
                        style={{
                          padding: '1rem',
                          border: '1px dashed var(--blocks-border)',
                          borderRadius: '0.25rem',
                          textAlign: 'center',
                          cursor: 'grab',
                        }}
                      >
                        {comp}
                      </div>
                    ),
                  )}
                </div>
              </div>
            </Tabs.Item>
          </Tabs.Root>
        </ResizableSidebar>
        <EditorLayout.Main>
          <SampleCanvas />
        </EditorLayout.Main>
        <ResizableSidebar
          position="right"
          defaultWidth={300}
          maxWidth={450}
          collapsed={rightCollapsed}
          onCollapsedChange={setRightCollapsed}
          header="Properties"
          title="Properties"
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
            schema={heroForm.jsonSchema}
            uiSchema={heroForm.uiSchema}
            validator={heroForm.validator}
            formData={formData}
            onChange={(data: IChangeEvent) => setFormData(data.formData)}
          />
        </ResizableSidebar>
        <FloatingBottomBar
          zoom={100}
          darkMode={darkMode}
          onDarkModeChange={setDarkMode}
        />
      </EditorLayout.Root>
    )
  },
}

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
    const doc = useMemo(() => createEditorDoc(), [])
    const dataSource = useMemo(() => createPageDocumentDataSource(doc), [doc])
    const [selectedId, setSelectedId] = useState<string | null>(null)
    const [darkMode, setDarkMode] = useState(false)
    const [leftCollapsed, setLeftCollapsed] = useState(false)
    const [rightCollapsed, setRightCollapsed] = useState(false)
    const [formData, setFormData] = useState(complexComponentData)

    // Get all section IDs to expand by default
    const allSectionIds = useMemo(() => {
      const ids: string[] = []
      const children = doc.getChildren('root')
      for (const childId of children) {
        const node = doc.getNode(childId)
        if (node?.type === 'section') {
          ids.push(childId)
        }
      }
      return ids
    }, [doc])

    return (
      <EditorLayout.Root>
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
        <ResizableSidebar
          position="left"
          minWidth={280}
          defaultWidth={280}
          maxWidth={400}
          collapsed={leftCollapsed}
          onCollapsedChange={setLeftCollapsed}
          header="Structure"
          title="Structure"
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
          <Tabs.Root>
            <Tabs.Item value="layers" label="Layers">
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
            </Tabs.Item>
            <Tabs.Item value="components" label="Components">
              <div style={{ padding: '0.5rem', fontSize: '0.75rem' }}>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: '0.5rem',
                  }}
                >
                  {['Text', 'Image', 'Button', 'Card', 'Form', 'Video'].map(
                    (comp) => (
                      <div
                        key={comp}
                        style={{
                          padding: '1rem',
                          border: '1px dashed var(--blocks-border)',
                          borderRadius: '0.25rem',
                          textAlign: 'center',
                          cursor: 'grab',
                        }}
                      >
                        {comp}
                      </div>
                    ),
                  )}
                </div>
              </div>
            </Tabs.Item>
          </Tabs.Root>
        </ResizableSidebar>
        <EditorLayout.Main>
          <SampleCanvas />
        </EditorLayout.Main>
        <ResizableSidebar
          position="right"
          defaultWidth={320}
          maxWidth={500}
          collapsed={rightCollapsed}
          onCollapsedChange={setRightCollapsed}
          header="Properties"
          title="Properties"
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
            schema={complexComponentForm.jsonSchema}
            uiSchema={complexComponentForm.uiSchema}
            validator={complexComponentForm.validator}
            formData={formData}
            onChange={(data: IChangeEvent) => setFormData(data.formData)}
          />
        </ResizableSidebar>
        <FloatingBottomBar
          zoom={100}
          darkMode={darkMode}
          onDarkModeChange={setDarkMode}
        />
      </EditorLayout.Root>
    )
  },
}

/**
 * Mobile-friendly layout (sidebars closed)
 */
export const MobileView: Story = {
  render: () => (
    <EditorLayout.Root>
      <Topbar
        menubar={<Menubar menus={defaultMenus.slice(0, 1)} />}
        trailing={<Avatar fallback="JD" size="sm" />}
      />
      <EditorLayout.Main>
        <SampleCanvas />
      </EditorLayout.Main>
      <FloatingBottomBar zoom={100} />
    </EditorLayout.Root>
  ),
}
