import { type ComponentProps, useMemo, useState } from 'react'

import type { IChangeEvent } from '@rjsf/core'

import { File, Folder, X } from 'lucide-react'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import {
  NODE_TYPE_SLOT,
  type NodeData,
  type PageDocument,
  createPageDocument,
} from '#cms'
import { defineComponent, field } from '#schema'
import { Avatar } from '#ui/avatar'
import { JsonForm } from '#ui/form/json-form'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'
import { IconButton } from '#ui/icon-button'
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

import { demoMenus, publishActions } from '../demo-menus.story-fixtures.js'
import * as EditorLayout from './namespace.js'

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

const EDITOR_OUTLINE: [section: string, components: [string, string][]][] = [
  [
    'Header',
    [
      ['Logo', 'image'],
      ['Navigation', 'nav'],
    ],
  ],
  [
    'Hero',
    [
      ['Headline', 'text'],
      ['Subheadline', 'text'],
      ['CTA Button', 'button'],
    ],
  ],
  [
    'Features',
    [
      ['Feature 1', 'card'],
      ['Feature 2', 'card'],
      ['Feature 3', 'card'],
    ],
  ],
  ['Testimonials', []],
  ['Footer', []],
]

function createEditorDoc(): PageDocument<StoryRegistry> {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: storyRegistry })

  ydoc.transact(() => {
    for (const [section, components] of EDITOR_OUTLINE) {
      const sectionId = doc.addNode('root', 'section', { name: section })
      for (const [name, componentType] of components) {
        doc.addNode(sectionId, 'component', { name, componentType })
      }
    }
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

const meta = preview.meta({
  title: 'UI/Layout/EditorLayout',
  component: EditorLayout.Root,
  parameters: {
    layout: 'fullscreen',
  },
})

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
export const Default = meta.story({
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
})

const COMPONENT_PALETTE = ['Text', 'Image', 'Button', 'Card', 'Form', 'Video']

function ComponentPalette() {
  return (
    <div style={{ padding: '0.5rem', fontSize: '0.75rem' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '0.5rem',
        }}
      >
        {COMPONENT_PALETTE.map((comp) => (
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
        ))}
      </div>
    </div>
  )
}

function StructureTabs() {
  const doc = useMemo(() => createEditorDoc(), [])
  const dataSource = useMemo(() => createPageDocumentDataSource(doc), [doc])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const sectionIds = useMemo(
    () =>
      doc
        .getChildren('root')
        .filter((childId) => doc.getNode(childId)?.type === 'section'),
    [doc],
  )

  return (
    <Tabs.Root>
      <Tabs.Item value="layers" label="Layers">
        <div style={{ height: 'calc(100vh - 200px)' }}>
          <Tree
            dataSource={dataSource}
            getNodeLabel={getNodeLabel}
            getNodeIcon={getNodeIcon}
            selectedId={selectedId}
            onSelectChange={setSelectedId}
            defaultExpandedIds={sectionIds}
          />
        </div>
      </Tabs.Item>
      <Tabs.Item value="components" label="Components">
        <ComponentPalette />
      </Tabs.Item>
    </Tabs.Root>
  )
}

function ClosableSidebar({
  title,
  children,
  ...props
}: Pick<
  ComponentProps<typeof ResizableSidebar>,
  'position' | 'minWidth' | 'defaultWidth' | 'maxWidth' | 'children'
> & { title: string }) {
  const [collapsed, setCollapsed] = useState(false)
  return (
    <ResizableSidebar
      {...props}
      collapsed={collapsed}
      onCollapsedChange={setCollapsed}
      header={title}
      title={title}
      headerSuffix={
        <IconButton
          size="sm"
          variant="ghost"
          aria-label="Close sidebar"
          onClick={() => setCollapsed(true)}
        >
          <X />
        </IconButton>
      }
    >
      {children}
    </ResizableSidebar>
  )
}

function FullEditor<T>({
  form,
  initialData,
  propertiesWidth,
}: {
  form: ReturnType<typeof componentSchemaToFormSchemaProps>
  initialData: T
  propertiesWidth: { defaultWidth: number; maxWidth: number }
}) {
  const [darkMode, setDarkMode] = useState(false)
  const [formData, setFormData] = useState(initialData)

  return (
    <EditorLayout.Root>
      <Topbar
        menubar={<Menubar menus={demoMenus} />}
        actions={publishActions}
        trailing={
          <Avatar
            src="https://i.pravatar.cc/150?u=editor"
            alt="John Doe"
            size="sm"
          />
        }
      />
      <ClosableSidebar
        position="left"
        minWidth={280}
        defaultWidth={280}
        maxWidth={400}
        title="Structure"
      >
        <StructureTabs />
      </ClosableSidebar>
      <EditorLayout.Main>
        <SampleCanvas />
      </EditorLayout.Main>
      <ClosableSidebar position="right" {...propertiesWidth} title="Properties">
        <JsonForm
          popoverPosition="left"
          schema={form.jsonSchema}
          uiSchema={form.uiSchema}
          validator={form.validator}
          formData={formData}
          onChange={(data: IChangeEvent) => setFormData(data.formData as T)}
        />
      </ClosableSidebar>
      <FloatingBottomBar
        zoom="100%"
        darkMode={darkMode}
        onDarkModeChange={setDarkMode}
      />
    </EditorLayout.Root>
  )
}

/**
 * Full features editor layout: Tree sidebar for page structure and JsonForm
 * sidebar for property editing, both resizable (double-click to expand to max width).
 */
export const FullFeatures = meta.story({
  render: () => (
    <FullEditor
      form={heroForm}
      initialData={{
        headline: 'Welcome to our site',
        subheadline: 'The best solution for your needs',
        ctaText: 'Get Started',
        alignment: 'center',
        backgroundColor: 'gradient',
      }}
      propertiesWidth={{ defaultWidth: 300, maxWidth: 450 }}
    />
  ),
})

/**
 * Full features editor exercising JsonForm with nested objects, deeply
 * nested objects, arrays of objects, and simple arrays.
 */
export const ComplexNestedForm = meta.story({
  render: () => (
    <FullEditor
      form={complexComponentForm}
      initialData={complexComponentData}
      propertiesWidth={{ defaultWidth: 320, maxWidth: 500 }}
    />
  ),
})

/**
 * Mobile-friendly layout (sidebars closed)
 */
export const MobileView = meta.story({
  render: () => (
    <EditorLayout.Root>
      <Topbar
        menubar={<Menubar menus={demoMenus.slice(0, 1)} />}
        trailing={<Avatar fallback="JD" size="sm" />}
      />
      <EditorLayout.Main>
        <SampleCanvas />
      </EditorLayout.Main>
      <FloatingBottomBar zoom="100%" />
    </EditorLayout.Root>
  ),
})
