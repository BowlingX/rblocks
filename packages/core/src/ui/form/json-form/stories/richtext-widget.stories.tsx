'use client'

import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { getSchema } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { prosemirrorJSONToYXmlFragment } from '@tiptap/y-tiptap'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
// Warm up lazy chunks
// oxlint-disable-next-line import/no-unassigned-import
import '#ui/form/json-form/theme/fields/richtext-field/richtext-field.jsx'
import { pm } from '#tiptap/__fixtures__/pm-builder.js'
import { dragWithDragImage } from '#ui/__fixtures__/drag-events.js'
import { type ProxyConfig, createYMapProxy } from '#yjs'

import { JsonForm } from '../json-form.js'
import { YjsFormProvider } from '../theme/yjs-form-provider.js'

function findEditor(canvasElement: HTMLElement) {
  return waitFor(() => {
    const editor = canvasElement.querySelector<HTMLElement>(
      '[contenteditable="true"]',
    )
    if (!editor) throw new Error('The richtext editor has not mounted yet.')
    return editor
  })
}

const pmSchema = getSchema([StarterKit])

// Augment Window interface for test utilities
declare global {
  interface Window {
    __testFragment?: Y.XmlFragment
  }
}

/**
 * Create test data with a properly integrated Y.XmlFragment.
 */
function createTestSetup(json: object) {
  const doc = new Y.Doc()
  const rootMap = doc.getMap('root')
  const dataMap = new Y.Map<unknown>()
  const fragment = new Y.XmlFragment()

  // Integrate into document first
  rootMap.set('data', dataMap)
  dataMap.set('content', fragment)

  // Now populate the fragment
  prosemirrorJSONToYXmlFragment(pmSchema, json, fragment)

  const config: ProxyConfig = { doc }
  const proxy = createYMapProxy(dataMap, config)

  return { doc, fragment, proxy }
}

/**
 * Create nested test data structure.
 */
function createNestedTestSetup() {
  const doc = new Y.Doc()
  const rootMap = doc.getMap('root')
  const dataMap = new Y.Map<unknown>()
  const nestedMap = new Y.Map<unknown>()
  const fragment = new Y.XmlFragment()

  rootMap.set('data', dataMap)
  dataMap.set('nested', nestedMap)
  nestedMap.set('content', fragment)

  prosemirrorJSONToYXmlFragment(
    pmSchema,
    {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Nested content' }],
        },
      ],
    },
    fragment,
  )

  const config: ProxyConfig = { doc }
  const proxy = createYMapProxy(dataMap, config)

  return { doc, fragment, proxy }
}

const meta = preview.meta({
  title: 'UI/Form/JSONForm/RichTextField',
  parameters: {
    layout: 'centered',
  },
})

const basicSchema: RJSFSchema = {
  type: 'object',
  properties: {
    content: {
      type: 'object',
      additionalProperties: true,
      title: 'Content',
      description: 'Rich text content field',
    },
  },
}

const basicUiSchema: UiSchema = {
  content: {
    'ui:field': 'RichTextField',
  },
}

export const Default = meta.story({
  render: () => {
    const { proxy } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Hello world! This is editable rich text.' },
          ],
        },
      ],
    })

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify content renders
    await expect(await canvas.findByText(/Hello world/u)).toBeInTheDocument()

    // Verify editor is editable
    const editor = await findEditor(canvasElement)
    await expect(editor).toBeInTheDocument()
  },
})

export const WithMultipleParagraphs = meta.story({
  render: () => {
    const { proxy } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'First paragraph with some text.' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Second paragraph with more text.' }],
        },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Third paragraph for good measure.' },
          ],
        },
      ],
    })

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(
      await canvas.findByText(/First paragraph/u),
    ).toBeInTheDocument()
    await expect(
      await canvas.findByText(/Second paragraph/u),
    ).toBeInTheDocument()
    await expect(
      await canvas.findByText(/Third paragraph/u),
    ).toBeInTheDocument()
  },
})

export const EmptyContent = meta.story({
  render: () => {
    const doc = new Y.Doc()
    const rootMap = doc.getMap('root')
    const dataMap = new Y.Map<unknown>()
    const fragment = new Y.XmlFragment()
    rootMap.set('data', dataMap)
    dataMap.set('content', fragment)

    const config: ProxyConfig = { doc }
    const proxy = createYMapProxy(dataMap, config)

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    // Verify editor is present even with empty content
    const editor = await findEditor(canvasElement)
    await expect(editor).toBeInTheDocument()
  },
})

export const EditableInteraction = meta.story({
  render: () => {
    const { proxy, fragment } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Click here and type...' }],
        },
      ],
    })

    window.__testFragment = fragment

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()

    // Find and click the editor
    const editor = await findEditor(canvasElement)
    await expect(editor).toBeInTheDocument()

    if (editor) {
      await user.click(editor)
      await user.type(editor, ' Added text!')
    }

    // Verify the Y.XmlFragment was updated
    const fragment = window.__testFragment as Y.XmlFragment
    const content = fragment.toString()
    await expect(content).toContain('Added text')
  },
})

export const NestedFieldPath = meta.story({
  render: () => {
    const { proxy } = createNestedTestSetup()

    const nestedSchema: RJSFSchema = {
      type: 'object',
      properties: {
        nested: {
          type: 'object',
          title: 'Nested Object',
          properties: {
            content: {
              type: 'object',
              additionalProperties: true,
              title: 'Nested Content',
            },
          },
        },
      },
    }

    const nestedUiSchema: UiSchema = {
      nested: {
        content: {
          'ui:field': 'RichTextField',
        },
      },
    }

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={nestedSchema}
          uiSchema={nestedUiSchema}
          formData={{}}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify nested content renders
    await expect(await canvas.findByText(/Nested content/u)).toBeInTheDocument()
  },
})

export const StandaloneMode = meta.story({
  render: () => {
    // No YjsFormProvider - field should work in standalone mode
    return (
      <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
    )
  },
  play: async ({ canvasElement }) => {
    // Verify editor is present and functional in standalone mode
    const editor = await findEditor(canvasElement)
    await expect(editor).toBeInTheDocument()

    // Verify it's in standalone mode
    const container = canvasElement.querySelector('[data-mode="standalone"]')
    await expect(container).toBeInTheDocument()
  },
})

/** Dragging an asset in the field editor shows the shared label drag preview, like the canvas. */
export const AssetDragUsesLabelPreview = meta.story({
  render: () => (
    <JsonForm
      schema={basicSchema}
      uiSchema={{
        content: {
          'ui:field': 'RichTextField',
          'ui:options': { assets: { accept: ['image'] } },
        },
      }}
      formData={{ content: pm.doc(pm.p('Alpha'), pm.asset('asset-1')) }}
    />
  ),
  play: async ({ canvasElement }) => {
    const dragHandle = await waitFor(() => {
      const el = canvasElement.querySelector<HTMLElement>('[data-drag-handle]')
      if (!el) throw new Error('asset drag handle missing')
      return el
    })
    const paragraph = canvasElement.querySelector<HTMLElement>(
      '[contenteditable="true"] p',
    )!

    expect((await dragWithDragImage(dragHandle, paragraph))?.textContent).toBe(
      'Image',
    )
  },
})

export const WithFormattedText = meta.story({
  render: () => {
    const { proxy } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Normal text, ' },
            {
              type: 'text',
              marks: [{ type: 'bold' }],
              text: 'bold text',
            },
            { type: 'text', text: ', and ' },
            {
              type: 'text',
              marks: [{ type: 'italic' }],
              text: 'italic text',
            },
            { type: 'text', text: '.' },
          ],
        },
      ],
    })

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    await expect(await canvas.findByText(/Normal text/u)).toBeInTheDocument()

    const boldElement = canvasElement.querySelector('strong')
    await expect(boldElement).toBeInTheDocument()
    await expect(boldElement?.textContent).toBe('bold text')

    const italicElement = canvasElement.querySelector('em')
    await expect(italicElement).toBeInTheDocument()
    await expect(italicElement?.textContent).toBe('italic text')
  },
})

export const WithUiSchemaOptions = meta.story({
  render: () => {
    const { proxy } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Text content' }],
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Heading content' }],
        },
      ],
    })

    const uiSchemaWithOptions: UiSchema = {
      content: {
        'ui:field': 'RichTextField',
        'ui:options': {
          singleBlock: null,
        },
      },
    }

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={basicSchema}
          uiSchema={uiSchemaWithOptions}
          formData={{}}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify content renders correctly
    await expect(await canvas.findByText(/Text content/u)).toBeInTheDocument()
    await expect(
      await canvas.findByText(/Heading content/u),
    ).toBeInTheDocument()

    // Verify editor is present and functional
    const editor = await findEditor(canvasElement)
    await expect(editor).toBeInTheDocument()
  },
})

export const WithSingleBlockMode = meta.story({
  render: () => {
    const { proxy } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Single paragraph only' }],
        },
      ],
    })

    const uiSchemaWithSingleBlock: UiSchema = {
      content: {
        'ui:field': 'RichTextField',
        'ui:options': {
          singleBlock: { tag: 'paragraph' },
        },
      },
    }

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={basicSchema}
          uiSchema={uiSchemaWithSingleBlock}
          formData={{}}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Verify content renders
    await expect(
      await canvas.findByText(/Single paragraph only/u),
    ).toBeInTheDocument()

    // Verify editor is present and functional
    const editor = await findEditor(canvasElement)
    await expect(editor).toBeInTheDocument()

    // In single block mode, the editor only allows one paragraph
    // Verify there is exactly one paragraph element
    const paragraphs = canvasElement.querySelectorAll('.ProseMirror > p')
    await expect(paragraphs.length).toBe(1)
  },
})

// TODO: WithComponentSchema story requires featuresSchema from next-integration.
// Skipped until the schema can be provided from core or injected.
// export const WithComponentSchema: Story = { ... }

/**
 * Test RichTextField custom field directly with explicit ui:field configuration.
 */
export const WithCustomField = meta.story({
  render: () => {
    const { proxy } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Testing custom field' }],
        },
      ],
    })

    const schema: RJSFSchema = {
      type: 'object',
      properties: {
        content: { type: 'object', additionalProperties: true },
      },
    }

    const uiSchema: UiSchema = {
      content: {
        'ui:field': 'RichTextField',
        'ui:title': 'Content',
      },
    }

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm schema={schema} uiSchema={uiSchema} formData={{}} />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    // Verify the TipTap editor renders
    const editor = await findEditor(canvasElement)
    await expect(editor).toBeInTheDocument()

    // Verify content renders
    const canvas = within(canvasElement)
    await expect(
      await canvas.findByText(/Testing custom field/u),
    ).toBeInTheDocument()
  },
})
