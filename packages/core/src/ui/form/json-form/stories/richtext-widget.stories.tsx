'use client'

import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import { getSchema } from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import { prosemirrorJSONToYXmlFragment } from '@tiptap/y-tiptap'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { withGoneAsset } from '#cms/assets/image-edit/__fixtures__/image-edit-story-fixtures.jsx'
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

function createTestSetup(json: object | null, path = ['content']) {
  const doc = new Y.Doc()
  const dataMap = new Y.Map<unknown>()
  const fragment = new Y.XmlFragment()
  doc.getMap('root').set('data', dataMap)

  const parent = path.slice(0, -1).reduce((map, key) => {
    const child = new Y.Map<unknown>()
    map.set(key, child)
    return child
  }, dataMap)
  parent.set(path.at(-1)!, fragment)

  if (json) prosemirrorJSONToYXmlFragment(pmSchema, json, fragment)

  const config: ProxyConfig = { doc }
  return { fragment, proxy: createYMapProxy(dataMap, config) }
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

const richTextUi = (options: Record<string, unknown>): UiSchema => ({
  content: { 'ui:field': 'RichTextField', ...options },
})

function YjsRichText({
  setup,
  schema = basicSchema,
  uiSchema = basicUiSchema,
}: {
  setup: ReturnType<typeof createTestSetup>
  schema?: RJSFSchema
  uiSchema?: UiSchema
}) {
  return (
    <YjsFormProvider proxy={setup.proxy}>
      <JsonForm schema={schema} uiSchema={uiSchema} formData={{}} />
    </YjsFormProvider>
  )
}

async function expectTexts(canvasElement: HTMLElement, ...texts: RegExp[]) {
  const canvas = within(canvasElement)
  for (const text of texts) {
    // oxlint-disable-next-line no-await-in-loop
    await expect(await canvas.findByText(text)).toBeInTheDocument()
  }
}

let editableFragment: Y.XmlFragment | undefined

function renderEditable(json: object) {
  const setup = createTestSetup(json)
  editableFragment = setup.fragment
  return <YjsRichText setup={setup} />
}

export const Default = meta.story({
  render: () => (
    <YjsRichText
      setup={createTestSetup(
        pm.doc(pm.p('Hello world! This is editable rich text.')),
      )}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectTexts(canvasElement, /Hello world/u)
    await expect(await findEditor(canvasElement)).toBeInTheDocument()
  },
})

export const WithMultipleParagraphs = meta.story({
  render: () => (
    <YjsRichText
      setup={createTestSetup(
        pm.doc(
          pm.p('First paragraph with some text.'),
          pm.p('Second paragraph with more text.'),
          pm.p('Third paragraph for good measure.'),
        ),
      )}
    />
  ),
  play: ({ canvasElement }) =>
    expectTexts(
      canvasElement,
      /First paragraph/u,
      /Second paragraph/u,
      /Third paragraph/u,
    ),
})

export const EmptyContent = meta.story({
  render: () => <YjsRichText setup={createTestSetup(null)} />,
  play: async ({ canvasElement }) => {
    await expect(await findEditor(canvasElement)).toBeInTheDocument()
  },
})

export const EditableInteraction = meta.story({
  render: () => renderEditable(pm.doc(pm.p('Click here and type...'))),
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const editor = await findEditor(canvasElement)
    await user.click(editor)
    await user.type(editor, ' Added text!')

    await expect(editableFragment?.toString()).toContain('Added text')
  },
})

/** Selecting everything and deleting it as the first edit clears the stored text too. */
export const ClearAllAsFirstEdit = meta.story({
  render: () => renderEditable(pm.doc(pm.p('Remove me'))),
  play: async ({ canvasElement }) => {
    const editor = await findEditor(canvasElement)
    await userEvent.click(editor)
    const selection = editor.ownerDocument.getSelection()!
    selection.selectAllChildren(editor)
    await waitFor(() => expect(selection.toString()).toBe('Remove me'))
    await userEvent.keyboard('{Backspace}')

    await waitFor(() =>
      expect(editableFragment?.toString()).toBe('<paragraph></paragraph>'),
    )
  },
})

export const NestedFieldPath = meta.story({
  render: () => (
    <YjsRichText
      setup={createTestSetup(pm.doc(pm.p('Nested content')), [
        'nested',
        'content',
      ])}
      schema={{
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
      }}
      uiSchema={{ nested: { content: { 'ui:field': 'RichTextField' } } }}
    />
  ),
  play: ({ canvasElement }) => expectTexts(canvasElement, /Nested content/u),
})

export const StandaloneMode = meta.story({
  render: () => (
    <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
  ),
  play: async ({ canvasElement }) => {
    await expect(await findEditor(canvasElement)).toBeInTheDocument()
    await expect(
      canvasElement.querySelector('[data-mode="standalone"]'),
    ).toBeInTheDocument()
  },
})

function AssetForm() {
  return (
    <JsonForm
      schema={basicSchema}
      uiSchema={richTextUi({ 'ui:options': { assets: { accept: ['image'] } } })}
      formData={{ content: pm.doc(pm.p('Alpha'), pm.asset('asset-1')) }}
    />
  )
}

/** Dragging an asset in the field editor shows the shared label drag preview, like the canvas. */
export const AssetDragUsesLabelPreview = meta.story({
  render: () => <AssetForm />,
  play: async ({ canvasElement }) => {
    const dragHandle = await waitFor(() => {
      const el = canvasElement.querySelector<HTMLElement>('[data-drag-handle]')
      if (!el) throw new Error('asset drag handle missing')
      return el
    })
    const paragraph = (await findEditor(canvasElement)).querySelector('p')!

    expect((await dragWithDragImage(dragHandle, paragraph))?.textContent).toBe(
      'Image',
    )
  },
})

/** An unselected gone-asset notice drags from its node view, which still shows the label preview. */
export const GoneAssetDragUsesLabelPreview = meta.story({
  decorators: [withGoneAsset],
  render: () => <AssetForm />,
  play: async ({ canvasElement }) => {
    const notice = await within(canvasElement).findByText(
      'This asset is no longer in the library',
    )
    const nodeView = notice.closest<HTMLElement>('[draggable="true"]')!
    const paragraph = (await findEditor(canvasElement)).querySelector('p')!

    expect(
      (await dragWithDragImage(nodeView, paragraph, notice))?.textContent,
    ).toBe('Image')
  },
})

export const WithFormattedText = meta.story({
  render: () => (
    <YjsRichText
      setup={createTestSetup(
        pm.doc({
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Normal text, ' },
            { type: 'text', marks: [{ type: 'bold' }], text: 'bold text' },
            { type: 'text', text: ', and ' },
            { type: 'text', marks: [{ type: 'italic' }], text: 'italic text' },
            { type: 'text', text: '.' },
          ],
        }),
      )}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectTexts(canvasElement, /Normal text/u)

    const boldElement = canvasElement.querySelector('strong')
    await expect(boldElement).toBeInTheDocument()
    await expect(boldElement?.textContent).toBe('bold text')

    const italicElement = canvasElement.querySelector('em')
    await expect(italicElement).toBeInTheDocument()
    await expect(italicElement?.textContent).toBe('italic text')
  },
})

export const WithUiSchemaOptions = meta.story({
  render: () => (
    <YjsRichText
      setup={createTestSetup(
        pm.doc(pm.p('Text content'), pm.h(2, 'Heading content')),
      )}
      uiSchema={richTextUi({ 'ui:options': { singleBlock: null } })}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectTexts(canvasElement, /Text content/u, /Heading content/u)
    await expect(await findEditor(canvasElement)).toBeInTheDocument()
  },
})

export const WithSingleBlockMode = meta.story({
  render: () => (
    <YjsRichText
      setup={createTestSetup(pm.doc(pm.p('Single paragraph only')))}
      uiSchema={richTextUi({
        'ui:options': { singleBlock: { tag: 'paragraph' } },
      })}
    />
  ),
  play: async ({ canvasElement }) => {
    await expectTexts(canvasElement, /Single paragraph only/u)
    await expect(await findEditor(canvasElement)).toBeInTheDocument()
    await expect(
      canvasElement.querySelectorAll('.ProseMirror > p').length,
    ).toBe(1)
  },
})

/**
 * Test RichTextField custom field directly with explicit ui:field configuration.
 */
export const WithCustomField = meta.story({
  render: () => (
    <YjsRichText
      setup={createTestSetup(pm.doc(pm.p('Testing custom field')))}
      schema={{
        type: 'object',
        properties: {
          content: { type: 'object', additionalProperties: true },
        },
      }}
      uiSchema={richTextUi({ 'ui:title': 'Content' })}
    />
  ),
  play: async ({ canvasElement }) => {
    await expect(await findEditor(canvasElement)).toBeInTheDocument()
    await expectTexts(canvasElement, /Testing custom field/u)
  },
})
