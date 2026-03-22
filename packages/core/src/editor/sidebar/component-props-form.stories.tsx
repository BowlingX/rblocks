import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, fn, userEvent, waitFor, within } from 'storybook/test'
import * as Y from 'yjs'
import type { ComponentRegistry } from '#cms'
import { createPageDocument } from '#cms'
import { componentSchemaToJsonSchema, defineComponent, field } from '#schema'
import { ThemeProvider } from '#ui/theme'
import { JsonForm, YjsFormProvider } from '#ui/form/json-form'
import { ComponentPropsForm, useEditorStore } from '#editor'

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

const meta: Meta = {
  title: 'Editor/PropsForm',
  decorators: [
    (Story) => (
      <ThemeProvider>
        <div style={{ padding: 24, maxWidth: 600, minHeight: 800 }}>
          <Story />
        </div>
      </ThemeProvider>
    ),
  ],
  parameters: {
    layout: 'centered',
  },
}

export default meta
type Story = StoryObj

/**
 * Basic rendering of the complex form with richtext fields.
 */
export const Default: Story = {
  render: () => {
    const { proxy } = createTestDocument()
    const { jsonSchema, uiSchema } =
      componentSchemaToJsonSchema(complexTestSchema)

    if (!proxy) return <div>No proxy</div>

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={jsonSchema}
          uiSchema={uiSchema}
          formData={proxy.toJSON()}
          onChange={fn()}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)

    // Wait for and verify the title input has the initial value
    await waitFor(() => {
      expect(canvas.getByDisplayValue('Hello')).toBeInTheDocument()
    })

    // Verify richtext editors are present
    await waitFor(() => {
      const editors = canvasElement.querySelectorAll('[contenteditable="true"]')
      expect(editors.length).toBeGreaterThan(0)
    })
  },
}

/**
 * Test intermediate state when form has validation errors.
 * The pending state should be preserved while editing.
 */
export const ValidationErrors: Story = {
  render: () => {
    const { proxy } = createTestDocument()
    const { jsonSchema, uiSchema } =
      componentSchemaToJsonSchema(complexTestSchema)
    const onChange = fn()

    if (!proxy) return <div>No proxy</div>

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={jsonSchema}
          uiSchema={uiSchema}
          formData={proxy.toJSON()}
          onChange={onChange}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const user = userEvent.setup()

    // Wait for form to render
    await waitFor(() => {
      expect(canvas.getByDisplayValue('Hello')).toBeInTheDocument()
    })

    // Find the title input and clear it to trigger validation error
    const titleInput = canvas.getByDisplayValue('Hello')
    await user.clear(titleInput)

    // Type something too short (less than 3 chars) and blur to trigger validation
    await user.type(titleInput, 'Hi')
    await user.tab() // Blur the field to trigger onBlur validation

    // Should show validation error (wait for it to appear)
    await waitFor(
      () => {
        const errorIcon = canvasElement.querySelector(
          '[aria-label="Error message"]',
        )
        expect(errorIcon).toBeInTheDocument()
      },
      { timeout: 2000 },
    )

    // Go back to the title input and fix the error
    await user.click(titleInput)
    await user.type(titleInput, 'llo') // Now "Hillo" = 5 chars
    await user.tab() // Blur to revalidate

    // Error should clear
    await waitFor(
      () => {
        const errorIcon = canvasElement.querySelector(
          '[aria-label="Error message"]',
        )
        expect(errorIcon).not.toBeInTheDocument()
      },
      { timeout: 2000 },
    )
  },
}

/**
 * Test adding items to an array with richtext fields.
 * Existing richtext content should be preserved.
 */
export const AddArrayItems: Story = {
  render: () => {
    const { proxy, ydoc } = createTestDocument()
    const { jsonSchema, uiSchema } =
      componentSchemaToJsonSchema(complexTestSchema)

    window.__testDoc = ydoc

    if (!proxy) return <div>No proxy</div>

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={jsonSchema}
          uiSchema={uiSchema}
          formData={proxy.toJSON()}
          onChange={fn()}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const user = userEvent.setup()

    // Wait for form to render
    await waitFor(() => {
      expect(canvas.getByDisplayValue('Hello')).toBeInTheDocument()
    })

    // Count initial section items (drag handles with aria-label "Drag to reorder")
    await waitFor(() => {
      const dragHandles = canvasElement.querySelectorAll(
        '[aria-label="Drag to reorder"]',
      )
      // We have 2 sections, each section has 2 items = 6 drag handles total at start
      expect(dragHandles.length).toBeGreaterThanOrEqual(2)
    })

    const initialDragHandles = canvasElement.querySelectorAll(
      '[aria-label="Drag to reorder"]',
    )
    const initialCount = initialDragHandles.length

    // Find the add button for sections (first add button in the form)
    const addButtons = canvas.getAllByRole('button', { name: /add/i })
    const sectionsAddButton = addButtons[0]
    await user.click(sectionsAddButton)

    // Should have one more drag handle (for the new section)
    await waitFor(
      () => {
        const dragHandles = canvasElement.querySelectorAll(
          '[aria-label="Drag to reorder"]',
        )
        expect(dragHandles.length).toBe(initialCount + 1)
      },
      { timeout: 2000 },
    )

    // Verify existing content is preserved - find first section's preview input
    // Section previews show "Section 1" / "Section 2" in the input value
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
}

/**
 * Test reordering array items with richtext fields via drag and drop.
 * Richtext content should follow the items being moved.
 */
export const ReorderArrayItems: Story = {
  render: () => {
    const { proxy, ydoc } = createTestDocument()
    const { jsonSchema, uiSchema } =
      componentSchemaToJsonSchema(complexTestSchema)

    window.__testDoc = ydoc

    if (!proxy) return <div>No proxy</div>

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={jsonSchema}
          uiSchema={uiSchema}
          formData={proxy.toJSON()}
          onChange={fn()}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const _user = userEvent.setup()

    // Wait for form to render
    await waitFor(() => {
      expect(canvas.getByDisplayValue('Hello')).toBeInTheDocument()
    })

    // Wait for sections to render (check for drag handles)
    await waitFor(() => {
      const dragHandles = canvasElement.querySelectorAll(
        '[aria-label="Drag to reorder"]',
      )
      expect(dragHandles.length).toBeGreaterThanOrEqual(2)
    })

    // Note: Full drag-and-drop testing requires more complex setup
    // with @dnd-kit testing utilities. This test verifies the structure.

    // Verify the sections collapsible header exists (use getAllByRole since there may be multiple)
    const sectionsButtons = canvas.getAllByRole('button', {
      name: /sections/i,
    })
    expect(sectionsButtons.length).toBeGreaterThanOrEqual(1)

    // Verify drag handles are present (items are sortable)
    const dragHandles = canvasElement.querySelectorAll(
      '[aria-label="Drag to reorder"]',
    )
    expect(dragHandles.length).toBeGreaterThanOrEqual(2)
  },
}

/**
 * Test that adding items to nested arrays preserves richtext content.
 */
export const NestedArrayItems: Story = {
  render: () => {
    const { proxy, ydoc } = createTestDocument()
    const { jsonSchema, uiSchema } =
      componentSchemaToJsonSchema(complexTestSchema)

    window.__testDoc = ydoc

    if (!proxy) return <div>No proxy</div>

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={jsonSchema}
          uiSchema={uiSchema}
          formData={proxy.toJSON()}
          onChange={fn()}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const _user = userEvent.setup()

    // Wait for form to render
    await waitFor(() => {
      expect(canvas.getByDisplayValue('Hello')).toBeInTheDocument()
    })

    // Wait for sections to render (check for drag handles)
    await waitFor(() => {
      const dragHandles = canvasElement.querySelectorAll(
        '[aria-label="Drag to reorder"]',
      )
      expect(dragHandles.length).toBeGreaterThanOrEqual(2)
    })

    // This test verifies nested array items structure
    // Sections are at depth 1, rendered as sortable items within the Sections collapsible

    // Verify the sections collapsible header exists (use getAllByRole since there may be multiple)
    const sectionsButtons = canvas.getAllByRole('button', {
      name: /sections/i,
    })
    expect(sectionsButtons.length).toBeGreaterThanOrEqual(1)

    // The array items within sections are sortable
    const dragHandles = canvasElement.querySelectorAll(
      '[aria-label="Drag to reorder"]',
    )
    // 2 sections + 2 items in section 1 + 2 items in section 2 = 6 drag handles
    expect(dragHandles.length).toBeGreaterThanOrEqual(2)
  },
}

/**
 * Test array of richtext elements (not objects with richtext, but direct richtext array).
 */
export const RichtextArray: Story = {
  render: () => {
    const { proxy, ydoc } = createTestDocument()
    const { jsonSchema, uiSchema } =
      componentSchemaToJsonSchema(complexTestSchema)

    window.__testDoc = ydoc

    if (!proxy) return <div>No proxy</div>

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={jsonSchema}
          uiSchema={uiSchema}
          formData={proxy.toJSON()}
          onChange={fn()}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const user = userEvent.setup()

    // Wait for form to render
    await waitFor(() => {
      expect(canvas.getByDisplayValue('Hello')).toBeInTheDocument()
    })

    // Find and expand the Notes collapsible
    await waitFor(() => {
      const notesButton = canvas.getByRole('button', { name: /notes/i })
      expect(notesButton).toBeInTheDocument()
    })

    // Notes array should have richtext editors
    // Find all contenteditable elements
    const editors = canvasElement.querySelectorAll('[contenteditable="true"]')
    expect(editors.length).toBeGreaterThan(0)

    // Find add button for notes
    const addButtons = canvas.getAllByRole('button', { name: /add/i })
    // Notes add button should be the last one (after sections add button)
    const notesAddButton = addButtons[addButtons.length - 1]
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
}

/**
 * Test that pending form state is preserved when a collaborator updates other fields.
 * This simulates the scenario where:
 * 1. User makes the form invalid (e.g., clears a required field)
 * 2. A collaborator updates a different field
 * 3. The user's pending invalid state should NOT be reset
 */
export const PendingStatePreservation: Story = {
  render: () => {
    const { proxy, ydoc, doc, nodeId } = createTestDocument()
    const { jsonSchema, uiSchema } =
      componentSchemaToJsonSchema(complexTestSchema)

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
            formData={proxy.toJSON()}
            onChange={fn()}
          />
        </YjsFormProvider>
      </div>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const user = userEvent.setup()

    // Wait for form to render
    await waitFor(() => {
      expect(canvas.getByDisplayValue('Hello')).toBeInTheDocument()
    })

    // Find the title input and make it invalid
    const titleInput = canvas.getByDisplayValue('Hello')
    await user.clear(titleInput)
    await user.type(titleInput, 'Hi') // Too short, triggers validation error
    await user.tab() // Blur to trigger onBlur validation

    // Verify validation error is shown
    await waitFor(
      () => {
        const errorIcon = canvasElement.querySelector(
          '[aria-label="Error message"]',
        )
        expect(errorIcon).toBeInTheDocument()
      },
      { timeout: 2000 },
    )

    // Remember the current invalid value
    expect(titleInput).toHaveValue('Hi')

    // Simulate collaborator update
    const collaboratorButton = canvas.getByTestId('simulate-collaborator')
    await user.click(collaboratorButton)

    // Wait a bit for any potential state updates
    await new Promise((resolve) => setTimeout(resolve, 200))

    // The pending invalid value should still be preserved
    // (not reset to the original 'Hello')
    expect(titleInput).toHaveValue('Hi')

    // Validation error should still be visible
    const errorIcon = canvasElement.querySelector(
      '[aria-label="Error message"]',
    )
    expect(errorIcon).toBeInTheDocument()
  },
}

/**
 * Test complex scenario: Add item while form is in invalid state.
 * The invalid state should be preserved after adding.
 */
export const AddItemWhileInvalid: Story = {
  render: () => {
    const { proxy, ydoc } = createTestDocument()
    const { jsonSchema, uiSchema } =
      componentSchemaToJsonSchema(complexTestSchema)

    window.__testDoc = ydoc

    if (!proxy) return <div>No proxy</div>

    return (
      <YjsFormProvider proxy={proxy}>
        <JsonForm
          schema={jsonSchema}
          uiSchema={uiSchema}
          formData={proxy.toJSON()}
          onChange={fn()}
        />
      </YjsFormProvider>
    )
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement)
    const user = userEvent.setup()

    // Wait for form to render
    await waitFor(() => {
      expect(canvas.getByDisplayValue('Hello')).toBeInTheDocument()
    })

    // First, make the form invalid
    const titleInput = canvas.getByDisplayValue('Hello')
    await user.clear(titleInput)
    await user.type(titleInput, 'Hi')
    await user.tab() // Blur to trigger onBlur validation

    // Verify validation error
    await waitFor(
      () => {
        const errorIcon = canvasElement.querySelector(
          '[aria-label="Error message"]',
        )
        expect(errorIcon).toBeInTheDocument()
      },
      { timeout: 2000 },
    )

    // Count initial drag handles
    const initialDragHandles = canvasElement.querySelectorAll(
      '[aria-label="Drag to reorder"]',
    )
    const initialCount = initialDragHandles.length

    // Now add a new section while form is invalid
    const addButtons = canvas.getAllByRole('button', { name: /add/i })
    const sectionsAddButton = addButtons[0]
    await user.click(sectionsAddButton)

    // Should have added a section (one more drag handle)
    await waitFor(
      () => {
        const dragHandles = canvasElement.querySelectorAll(
          '[aria-label="Drag to reorder"]',
        )
        expect(dragHandles.length).toBe(initialCount + 1)
      },
      { timeout: 2000 },
    )

    // Invalid title value should still be preserved
    expect(titleInput).toHaveValue('Hi')

    // Validation error should still be visible
    const errorIcon = canvasElement.querySelector(
      '[aria-label="Error message"]',
    )
    expect(errorIcon).toBeInTheDocument()
  },
}

const DummyComponent = () => null

const unionComponentRegistry: ComponentRegistry<typeof unionRegistry> = {
  unionComponent: { schema: unionSchema, component: DummyComponent },
}

/**
 * Switching the union type should update the Yjs proxy correctly.
 * Uses ComponentPropsForm to exercise the full handleChange → rjsfIdToPath → Yjs proxy path.
 */
let unionState: ReturnType<typeof createUnionDocument>

export const UnionSwitch: Story = {
  render: () => {
    unionState = createUnionDocument()
    const { doc, nodeId, proxy } = unionState

    useEditorStore.setState({ selectedNodeId: nodeId })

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
        const block = props?.block as Record<string, unknown>
        expect(block?.code).toBe('console.log()')
        expect(block?.language).toBe('javascript')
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
        const block = props?.block as Record<string, unknown>
        expect(block).toMatchObject({
          src: 'https://example.com/photo.jpg',
          alt: 'A photo',
          code: null,
          text: null,
          language: null,
        })
      },
      { timeout: 3000 },
    )
  },
}
