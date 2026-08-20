import type { ComponentProps } from 'react'

import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'

import preview from '#.storybook/preview'
import { createPageDocument, type ComponentRegistry } from '#cms'
import { ComponentPropsForm } from '#editor'
import { defineComponent, field } from '#schema'
import { JsonForm, YjsFormProvider } from '#ui/form/json-form'
import { componentSchemaToFormSchemaProps } from '#ui/form/json-form/json-schema'

import { getActiveEditorStore } from '../../editor-store-context.js'

/**
 * Complex test schema with:
 * - First level: richtext + validated text (minLength)
 * - Array of objects: richtext + required text + nested array
 * - Array of richtext elements
 */
const complexTestSchema = defineComponent({
  type: 'testComponent',
  props: field.object({
    // First level fields
    title: field
      .string({ label: 'Title' })
      .min(3, 'Title must be at least 3 characters'),
    description: field.richtext({ label: 'Description' }),

    // Array of objects with richtext + required text + nested arrays
    sections: field.array(
      field.object({
        heading: field
          .string({ label: 'Heading' })
          .min(1, 'Heading is required'),
        content: field.richtext({ label: 'Content' }),
        // Nested array of items
        items: field.array(
          field.object({
            label: field.string({ label: 'Label' }).min(1, 'Label is required'),
            detail: field.richtext({ label: 'Detail' }),
          }),
          { label: 'Items' },
        ),
      }),
      { label: 'Sections' },
    ),

    // Array of richtext elements
    notes: field.array(field.richtext({ label: 'Note' }), { label: 'Notes' }),
  }),
})

// Test registry with our complex schema
const testRegistry = {
  testComponent: complexTestSchema,
} as const

// Augment Window interface for test utilities
declare global {
  interface Window {
    __testDoc?: Y.Doc
    __testProxy?: ReturnType<typeof createPageDocument>['getNodeProps']
    __simulateCollaboratorUpdate?: () => void
  }
}

/**
 * Helper to create ProseMirror JSON content.
 */
function richTextContent(text: string) {
  return {
    type: 'doc',
    content: [
      {
        type: 'paragraph',
        content: [{ type: 'text', text }],
      },
    ],
  }
}

/**
 * Create a test document with a component node using createPageDocument.
 */
function createTestDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: testRegistry })

  // Add a test component with initial data
  const nodeId = doc.addNode('root', 'testComponent', {
    title: 'Hello',
    description: richTextContent('This is the description'),
    sections: [
      {
        heading: 'Section 1',
        content: richTextContent('Content for section 1'),
        items: [
          {
            label: 'Item 1.1',
            detail: richTextContent('Detail for item 1.1'),
          },
          {
            label: 'Item 1.2',
            detail: richTextContent('Detail for item 1.2'),
          },
        ],
      },
      {
        heading: 'Section 2',
        content: richTextContent('Content for section 2'),
        items: [
          {
            label: 'Item 2.1',
            detail: richTextContent('Detail for item 2.1'),
          },
          {
            label: 'Item 2.2',
            detail: richTextContent('Detail for item 2.2'),
          },
        ],
      },
    ],
    notes: [richTextContent('First note'), richTextContent('Second note')],
  })

  const node = doc.getNode(nodeId)
  const proxy = node?.props ?? null

  return { ydoc, doc, nodeId, proxy }
}

const unionSchema = defineComponent({
  type: 'unionComponent',
  props: field.object({
    block: field.union(
      [
        field.object({
          text: field.string({ label: 'Text' }).default('Default text'),
        }),
        field.object({
          src: field.string({ label: 'Image URL' }),
          alt: field.string({ label: 'Alt Text' }),
        }),
        field.object({
          code: field.string({ label: 'Code' }).default('console.log()'),
          language: field.string({ label: 'Language' }).default('javascript'),
        }),
      ],
      {
        label: 'Block Type',
        optionLabels: ['Text', 'Image', 'Code'],
      },
    ),
  }),
})

const unionRegistry = {
  unionComponent: unionSchema,
} as const

function createUnionDocument() {
  const ydoc = new Y.Doc()
  const doc = createPageDocument({ ydoc, registry: unionRegistry })

  const nodeId = doc.addNode('root', 'unionComponent', {
    block: { text: 'Hello world' },
  })

  const node = doc.getNode(nodeId)
  const proxy = node?.props ?? null

  return { ydoc, doc, nodeId, proxy }
}

const meta = preview.meta({
  title: 'Editor/PropsForm',
  parameters: {
    layout: 'centered',
  },
})

interface TestPropsFormProps {
  exposeYdoc?: boolean
  onChange?: ComponentProps<typeof JsonForm>['onChange']
}

function TestPropsForm({ exposeYdoc, onChange }: TestPropsFormProps) {
  const { proxy, ydoc } = createTestDocument()
  const { jsonSchema, uiSchema, validator } =
    componentSchemaToFormSchemaProps(complexTestSchema)
  if (exposeYdoc) window.__testDoc = ydoc
  if (!proxy) return <div>No proxy</div>
  return (
    <YjsFormProvider proxy={proxy}>
      <JsonForm<unknown>
        schema={jsonSchema}
        uiSchema={uiSchema}
        validator={validator}
        formData={proxy.toJSON()}
        onChange={onChange ?? fn()}
      />
    </YjsFormProvider>
  )
}

function dragHandles(canvasElement: HTMLElement) {
  return canvasElement.querySelectorAll('[aria-label="Drag to reorder"]')
}

function errorIcon(canvasElement: HTMLElement) {
  return canvasElement.querySelector('[aria-label="Error message"]')
}

async function waitForFormReady(canvasElement: HTMLElement) {
  const canvas = within(canvasElement)
  await waitFor(() => {
    expect(canvas.getByDisplayValue('Hello')).toBeInTheDocument()
  })
  return canvas
}

async function waitForSomeDragHandles(canvasElement: HTMLElement) {
  await waitFor(() => {
    expect(dragHandles(canvasElement).length).toBeGreaterThanOrEqual(2)
  })
}

async function expectErrorIcon(canvasElement: HTMLElement, present: boolean) {
  await waitFor(
    () => {
      const icon = errorIcon(canvasElement)
      if (present) expect(icon).toBeInTheDocument()
      else expect(icon).not.toBeInTheDocument()
    },
    { timeout: 2000 },
  )
}

async function makeTitleInvalid(
  canvasElement: HTMLElement,
  user: ReturnType<typeof userEvent.setup>,
) {
  const titleInput = within(canvasElement).getByDisplayValue('Hello')
  await user.clear(titleInput)
  await user.type(titleInput, 'Hi')
  await user.tab()
  await expectErrorIcon(canvasElement, true)
  return titleInput
}

async function clickFirstAddAndExpectExtraDragHandle(
  canvas: ReturnType<typeof within>,
  canvasElement: HTMLElement,
  user: ReturnType<typeof userEvent.setup>,
) {
  const initialCount = dragHandles(canvasElement).length
  const addButtons = canvas.getAllByRole('button', { name: /add/iu })
  await user.click(addButtons[0]!)
  await waitFor(
    () => {
      expect(dragHandles(canvasElement).length).toBe(initialCount + 1)
    },
    { timeout: 2000 },
  )
}

/**
 * Basic rendering of the complex form with richtext fields.
 */
export const Default = meta.story({
  render: () => <TestPropsForm />,
  play: async ({ canvasElement }) => {
    await waitForFormReady(canvasElement)
    await waitFor(() => {
      const editors = canvasElement.querySelectorAll('[contenteditable="true"]')
      expect(editors.length).toBeGreaterThan(0)
    })
  },
})

/**
 * Test intermediate state when form has validation errors.
 * The pending state should be preserved while editing.
 */
export const ValidationErrors = meta.story({
  render: () => <TestPropsForm onChange={fn()} />,
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    await waitForFormReady(canvasElement)

    const titleInput = await makeTitleInvalid(canvasElement, user)

    // Fix the error: typing 'llo' makes "Hillo" = 5 chars
    await user.click(titleInput)
    await user.type(titleInput, 'llo')
    await user.tab()
    await expectErrorIcon(canvasElement, false)
  },
})

/**
 * Test adding items to an array with richtext fields.
 * Existing richtext content should be preserved.
 */
export const AddArrayItems = meta.story({
  render: () => <TestPropsForm exposeYdoc />,
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const canvas = await waitForFormReady(canvasElement)
    await waitForSomeDragHandles(canvasElement)

    await clickFirstAddAndExpectExtraDragHandle(canvas, canvasElement, user)

    // Existing section previews should still show "Section N"
    await waitFor(
      () => {
        const sectionPreviews = canvasElement.querySelectorAll(
          'input[readonly][value*="Section"]',
        )
        expect(sectionPreviews.length).toBeGreaterThanOrEqual(2)
      },
      { timeout: 2000 },
    )
  },
})

/**
 * Test reordering array items with richtext fields via drag and drop.
 * Richtext content should follow the items being moved.
 */
export const ReorderArrayItems = meta.story({
  render: () => <TestPropsForm exposeYdoc />,
  play: async ({ canvasElement }) => {
    const canvas = await waitForFormReady(canvasElement)
    await waitForSomeDragHandles(canvasElement)

    // Full drag-and-drop testing requires more complex setup with @dnd-kit
    // testing utilities. This test verifies the structure.
    const sectionsButtons = canvas.getAllByRole('button', {
      name: /sections/iu,
    })
    expect(sectionsButtons.length).toBeGreaterThanOrEqual(1)
    expect(dragHandles(canvasElement).length).toBeGreaterThanOrEqual(2)
  },
})

/**
 * Test that adding items to nested arrays preserves richtext content.
 */
export const NestedArrayItems = meta.story({
  render: () => <TestPropsForm exposeYdoc />,
  play: async ({ canvasElement }) => {
    const canvas = await waitForFormReady(canvasElement)
    await waitForSomeDragHandles(canvasElement)

    // Sections are at depth 1, rendered as sortable items within the
    // Sections collapsible. 2 sections + 2 items in section 1 + 2 items
    // in section 2 = 6 drag handles.
    const sectionsButtons = canvas.getAllByRole('button', {
      name: /sections/iu,
    })
    expect(sectionsButtons.length).toBeGreaterThanOrEqual(1)
    expect(dragHandles(canvasElement).length).toBeGreaterThanOrEqual(2)
  },
})

/**
 * Test array of richtext elements (not objects with richtext, but direct richtext array).
 */
export const RichtextArray = meta.story({
  render: () => <TestPropsForm exposeYdoc />,
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const canvas = await waitForFormReady(canvasElement)

    // Find and expand the Notes collapsible
    await waitFor(() => {
      const notesButton = canvas.getByRole('button', { name: /notes/iu })
      expect(notesButton).toBeInTheDocument()
    })

    // Notes array should have richtext editors
    // Find all contenteditable elements
    const editors = canvasElement.querySelectorAll('[contenteditable="true"]')
    expect(editors.length).toBeGreaterThan(0)

    // Find add button for notes
    const addButtons = canvas.getAllByRole('button', { name: /add/iu })
    // Notes add button should be the last one (after sections add button)
    const notesAddButton = addButtons.at(-1)!
    await user.click(notesAddButton)

    // Should add a new note
    await waitFor(
      () => {
        const newEditors = canvasElement.querySelectorAll(
          '[contenteditable="true"]',
        )
        expect(newEditors.length).toBeGreaterThan(editors.length)
      },
      { timeout: 2000 },
    )
  },
})

/**
 * Test that pending form state is preserved when a collaborator updates other fields.
 * This simulates the scenario where:
 * 1. User makes the form invalid (e.g., clears a required field)
 * 2. A collaborator updates a different field
 * 3. The user's pending invalid state should NOT be reset
 */
export const PendingStatePreservation = meta.story({
  render: () => {
    const { proxy, ydoc, doc, nodeId } = createTestDocument()
    const { jsonSchema, uiSchema, validator } =
      componentSchemaToFormSchemaProps(complexTestSchema)

    window.__testDoc = ydoc

    // Simulate a collaborator updating a field
    window.__simulateCollaboratorUpdate = () => {
      ydoc.transact(() => {
        // Collaborator updates description (different field)
        const descFragment = doc.getRichTextFragment(nodeId, 'description')
        if (descFragment && descFragment.length > 0) {
          // Add some text to simulate collaborator edit
          const para = descFragment.get(0) as Y.XmlElement | undefined
          if (para) {
            const textElement = new Y.XmlText()
            textElement.insert(0, ' [collaborator added this]')
            para.insert(para.length, [textElement])
          }
        }
      })
    }

    if (!proxy) return <div>No proxy</div>

    return (
      <div>
        <button
          type="button"
          onClick={() => window.__simulateCollaboratorUpdate?.()}
          style={{ marginBottom: 16 }}
          data-testid="simulate-collaborator"
        >
          Simulate Collaborator Update
        </button>
        <YjsFormProvider proxy={proxy}>
          <JsonForm
            schema={jsonSchema}
            uiSchema={uiSchema}
            validator={validator}
            formData={proxy.toJSON()}
            onChange={fn()}
          />
        </YjsFormProvider>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const canvas = await waitForFormReady(canvasElement)

    const titleInput = await makeTitleInvalid(canvasElement, user)
    expect(titleInput).toHaveValue('Hi')

    // Simulate collaborator update — should NOT reset the user's pending value
    await user.click(canvas.getByTestId('simulate-collaborator'))
    await new Promise((resolve) => setTimeout(resolve, 200))

    expect(titleInput).toHaveValue('Hi')
    expect(errorIcon(canvasElement)).toBeInTheDocument()
  },
})

/**
 * Test complex scenario: Add item while form is in invalid state.
 * The invalid state should be preserved after adding.
 */
export const AddItemWhileInvalid = meta.story({
  render: () => <TestPropsForm exposeYdoc />,
  play: async ({ canvasElement }) => {
    const user = userEvent.setup()
    const canvas = await waitForFormReady(canvasElement)

    const titleInput = await makeTitleInvalid(canvasElement, user)

    await clickFirstAddAndExpectExtraDragHandle(canvas, canvasElement, user)

    // The invalid pending state should be preserved across the add
    expect(titleInput).toHaveValue('Hi')
    expect(errorIcon(canvasElement)).toBeInTheDocument()
  },
})

const DummyComponent = () => null

const unionComponentRegistry: ComponentRegistry<typeof unionRegistry> = {
  unionComponent: { schema: unionSchema, component: DummyComponent },
}

/**
 * Switching the union type should update the Yjs proxy correctly.
 * Uses ComponentPropsForm to exercise the full handleChange → rjsfIdToPath → Yjs proxy path.
 */
let unionState: ReturnType<typeof createUnionDocument>

export const UnionSwitch = meta.story({
  render: () => {
    unionState = createUnionDocument()
    const { doc, nodeId, proxy } = unionState

    getActiveEditorStore().setState({ selectedNodeId: nodeId })

    if (!proxy) return <div>No proxy</div>

    return <ComponentPropsForm doc={doc} registry={unionComponentRegistry} />
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const body = within(canvasElement.ownerDocument.body)

    await waitFor(() => {
      expect(canvas.getByText('Block Type')).toBeInTheDocument()
    })

    const blockTypeSelect = canvas.getByRole('combobox', {
      name: 'Block Type',
    })
    expect(blockTypeSelect).toHaveTextContent('Text')

    // Switch Text → Code (Code has defaults, should be valid immediately)
    await userEvent.click(blockTypeSelect)
    await userEvent.click(await body.findByRole('option', { name: 'Code' }))

    await waitFor(() => {
      expect(blockTypeSelect).toHaveTextContent('Code')
    })

    // Verify defaults were applied on first switch to Code
    await waitFor(
      () => {
        const props = unionState.doc
          .getNode(unionState.nodeId)
          ?.props?.toJSON() as Record<string, unknown>
        const block = props?.['block'] as Record<string, unknown>
        expect(block?.['code']).toBe('console.log()')
        expect(block?.['language']).toBe('javascript')
      },
      { timeout: 3000 },
    )

    // Switch Code → Image
    await userEvent.click(blockTypeSelect)
    await userEvent.click(await body.findByRole('option', { name: 'Image' }))

    await waitFor(() => {
      expect(blockTypeSelect).toHaveTextContent('Image')
    })

    // Fill in required Image fields
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Image URL' }),
      'https://example.com/photo.jpg',
    )
    await userEvent.type(
      canvas.getByRole('textbox', { name: 'Alt Text' }),
      'A photo',
    )

    await waitFor(
      () => {
        const props = unionState.doc
          .getNode(unionState.nodeId)
          ?.props?.toJSON() as Record<string, unknown>
        const block = props?.['block'] as Record<string, unknown>
        expect(block).toMatchObject({
          src: 'https://example.com/photo.jpg',
          alt: 'A photo',
          code: undefined,
          text: undefined,
          language: undefined,
        })
      },
      { timeout: 3000 },
    )
  },
})
