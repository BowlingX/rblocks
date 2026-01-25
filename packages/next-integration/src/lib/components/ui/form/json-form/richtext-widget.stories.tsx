'use client';

import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { getSchema } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { expect, userEvent, within } from 'storybook/test';
import { prosemirrorJSONToYXmlFragment } from 'y-prosemirror';
import * as Y from 'yjs';
import { featuresSchema } from '@/lib/cms/schemas/features.schema';
import { ThemeProvider } from '@/lib/components/ui/theme';
import { componentSchemaToJsonSchema } from '@/lib/schema/json-schema';
import { createYMapProxy, type ProxyConfig } from '@/lib/yjs/proxy';
import JsonForm, { YjsFormProvider } from './json-form';

// Create ProseMirror schema for fragment conversion
const pmSchema = getSchema([StarterKit]);

// =============================================================================
// Test Utilities
// =============================================================================

/**
 * Create test data with a properly integrated Y.XmlFragment.
 */
function createTestSetup(json: object) {
  const doc = new Y.Doc();
  const rootMap = doc.getMap('root');
  const dataMap = new Y.Map<unknown>();
  const fragment = new Y.XmlFragment();

  // Integrate into document first
  rootMap.set('data', dataMap);
  dataMap.set('content', fragment);

  // Now populate the fragment
  prosemirrorJSONToYXmlFragment(pmSchema, json, fragment);

  const config: ProxyConfig = { doc };
  const proxy = createYMapProxy(dataMap, config);

  return { doc, fragment, proxy };
}

/**
 * Create nested test data structure.
 */
function createNestedTestSetup() {
  const doc = new Y.Doc();
  const rootMap = doc.getMap('root');
  const dataMap = new Y.Map<unknown>();
  const nestedMap = new Y.Map<unknown>();
  const fragment = new Y.XmlFragment();

  rootMap.set('data', dataMap);
  dataMap.set('nested', nestedMap);
  nestedMap.set('content', fragment);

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
  );

  const config: ProxyConfig = { doc };
  const proxy = createYMapProxy(dataMap, config);

  return { doc, fragment, proxy };
}

// =============================================================================
// Story Meta
// =============================================================================

const meta: Meta = {
  title: 'Forms/JSONForm/RichTextField',
  decorators: [
    (Story) => (
      <ThemeProvider>
        <div style={{ padding: 24, maxWidth: 600 }}>
          <Story />
        </div>
      </ThemeProvider>
    ),
  ],
  parameters: {
    layout: 'centered',
  },
};

export default meta;
type Story = StoryObj;

// =============================================================================
// Stories
// =============================================================================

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
};

const basicUiSchema: UiSchema = {
  content: {
    'ui:field': 'RichTextField',
  },
};

export const Default: Story = {
  render: () => {
    const { proxy, doc } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'Hello world! This is editable rich text.' },
          ],
        },
      ],
    });

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Verify content renders
    await expect(canvas.getByText(/Hello world/)).toBeInTheDocument();

    // Verify editor is editable
    const editor = canvasElement.querySelector('[contenteditable="true"]');
    await expect(editor).toBeInTheDocument();
  },
};

export const WithMultipleParagraphs: Story = {
  render: () => {
    const { proxy, doc } = createTestSetup({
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
    });

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText(/First paragraph/)).toBeInTheDocument();
    await expect(canvas.getByText(/Second paragraph/)).toBeInTheDocument();
    await expect(canvas.getByText(/Third paragraph/)).toBeInTheDocument();
  },
};

export const EmptyContent: Story = {
  render: () => {
    const doc = new Y.Doc();
    const rootMap = doc.getMap('root');
    const dataMap = new Y.Map<unknown>();
    const fragment = new Y.XmlFragment();
    rootMap.set('data', dataMap);
    dataMap.set('content', fragment);

    const config: ProxyConfig = { doc };
    const proxy = createYMapProxy(dataMap, config);

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    // Verify editor is present even with empty content
    const editor = canvasElement.querySelector('[contenteditable="true"]');
    await expect(editor).toBeInTheDocument();
  },
};

export const EditableInteraction: Story = {
  render: () => {
    const { proxy, fragment, doc } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Click here and type...' }],
        },
      ],
    });

    // Expose fragment for test verification
    (window as unknown as Record<string, unknown>).__testFragment = fragment;

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const user = userEvent.setup();

    // Find and click the editor
    const editor = canvasElement.querySelector('[contenteditable="true"]');
    await expect(editor).toBeInTheDocument();

    if (editor) {
      await user.click(editor);
      await user.type(editor, ' Added text!');
    }

    // Verify the Y.XmlFragment was updated
    const fragment = (window as unknown as Record<string, unknown>)
      .__testFragment as Y.XmlFragment;
    const content = fragment.toString();
    await expect(content).toContain('Added text');
  },
};

export const NestedFieldPath: Story = {
  render: () => {
    const { proxy, doc } = createNestedTestSetup();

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
    };

    const nestedUiSchema: UiSchema = {
      nested: {
        content: {
          'ui:field': 'RichTextField',
        },
      },
    };

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm
          schema={nestedSchema}
          uiSchema={nestedUiSchema}
          formData={{}}
        />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Verify nested content renders
    await expect(canvas.getByText(/Nested content/)).toBeInTheDocument();
  },
};

export const StandaloneMode: Story = {
  render: () => {
    // No YjsFormProvider - field should work in standalone mode
    return (
      <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
    );
  },
  play: async ({ canvasElement }) => {
    // Verify editor is present and functional in standalone mode
    const editor = canvasElement.querySelector('[contenteditable="true"]');
    await expect(editor).toBeInTheDocument();

    // Verify it's in standalone mode
    const container = canvasElement.querySelector('[data-mode="standalone"]');
    await expect(container).toBeInTheDocument();
  },
};

export const WithFormattedText: Story = {
  render: () => {
    const { proxy, doc } = createTestSetup({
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
    });

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm schema={basicSchema} uiSchema={basicUiSchema} formData={{}} />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText(/Normal text/)).toBeInTheDocument();

    // Check for bold and italic elements
    const boldElement = canvasElement.querySelector('strong');
    await expect(boldElement).toBeInTheDocument();
    await expect(boldElement?.textContent).toBe('bold text');

    const italicElement = canvasElement.querySelector('em');
    await expect(italicElement).toBeInTheDocument();
    await expect(italicElement?.textContent).toBe('italic text');
  },
};

export const WithUiSchemaOptions: Story = {
  render: () => {
    const { proxy, doc } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Text with custom classes' }],
        },
        {
          type: 'heading',
          attrs: { level: 2 },
          content: [{ type: 'text', text: 'Heading with custom class' }],
        },
      ],
    });

    const uiSchemaWithOptions: UiSchema = {
      content: {
        'ui:field': 'RichTextField',
        'ui:options': {
          placeholder: 'Enter your content...',
          nodeClasses: {
            paragraph: 'custom-paragraph-class',
            heading: 'custom-heading-class',
          },
        },
      },
    };

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm
          schema={basicSchema}
          uiSchema={uiSchemaWithOptions}
          formData={{}}
        />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Verify content renders correctly
    await expect(
      canvas.getByText(/Text with custom classes/),
    ).toBeInTheDocument();
    await expect(
      canvas.getByText(/Heading with custom class/),
    ).toBeInTheDocument();

    // Verify editor is present and functional
    const editor = canvasElement.querySelector('[contenteditable="true"]');
    await expect(editor).toBeInTheDocument();

    // Verify nodeClasses are applied to paragraph (via TipTap extension)
    const paragraph = canvasElement.querySelector('p.custom-paragraph-class');
    await expect(paragraph).toBeInTheDocument();

    // Verify nodeClasses are applied to heading (via TipTap extension)
    const heading = canvasElement.querySelector('h2.custom-heading-class');
    await expect(heading).toBeInTheDocument();
  },
};

export const WithSingleBlockMode: Story = {
  render: () => {
    const { proxy, doc } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Single paragraph only' }],
        },
      ],
    });

    const uiSchemaWithSingleBlock: UiSchema = {
      content: {
        'ui:field': 'RichTextField',
        'ui:options': {
          singleBlock: { tag: 'paragraph' },
        },
      },
    };

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm
          schema={basicSchema}
          uiSchema={uiSchemaWithSingleBlock}
          formData={{}}
        />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    // Verify content renders
    await expect(canvas.getByText(/Single paragraph only/)).toBeInTheDocument();

    // Verify editor is present and functional
    const editor = canvasElement.querySelector('[contenteditable="true"]');
    await expect(editor).toBeInTheDocument();

    // In single block mode, the editor only allows one paragraph
    // Verify there is exactly one paragraph element
    const paragraphs = canvasElement.querySelectorAll('.ProseMirror > p');
    await expect(paragraphs.length).toBe(1);
  },
};

/**
 * Test the integrated case using componentSchemaToJsonSchema with a real schema.
 * This verifies that field.richtext() properly generates the RichTextWidget uiSchema.
 */
export const WithComponentSchema: Story = {
  render: () => {
    // Use the real textSchema which includes field.richtext()
    const { jsonSchema, uiSchema } =
      componentSchemaToJsonSchema(featuresSchema);

    // Create Y.js data structure matching the schema
    const doc = new Y.Doc();
    const rootMap = doc.getMap('root');
    const dataMap = new Y.Map<unknown>();

    rootMap.set('data', dataMap);

    const config: ProxyConfig = { doc };
    const proxy = createYMapProxy(dataMap, config);

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm
          schema={jsonSchema}
          uiSchema={uiSchema}
          onChange={(data) => {
            console.log(data.formData);
          }}
          formData={{}}
        />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    // Verify the richtext field is rendered as a TipTap editor (contenteditable)
    // If widget detection fails, it would render as a plain textarea or object form
    const editor = canvasElement.querySelector('[contenteditable="true"]');
    await expect(editor).toBeInTheDocument();

    // Verify it's NOT a plain textarea (which would be used if widget detection fails)
    const textarea = canvasElement.querySelector('textarea');
    await expect(textarea).not.toBeInTheDocument();
  },
};

/**
 * Test RichTextField custom field directly with explicit ui:field configuration.
 */
export const WithCustomField: Story = {
  render: () => {
    const { doc, proxy } = createTestSetup({
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Testing custom field' }],
        },
      ],
    });

    const schema: RJSFSchema = {
      type: 'object',
      properties: {
        content: { type: 'object', additionalProperties: true },
      },
    };

    const uiSchema: UiSchema = {
      content: {
        'ui:field': 'RichTextField',
        'ui:title': 'Content',
      },
    };

    return (
      <YjsFormProvider yjsProps={proxy} ydoc={doc}>
        <JsonForm schema={schema} uiSchema={uiSchema} formData={{}} />
      </YjsFormProvider>
    );
  },
  play: async ({ canvasElement }) => {
    // Verify the TipTap editor renders
    const editor = canvasElement.querySelector('[contenteditable="true"]');
    await expect(editor).toBeInTheDocument();

    // Verify content renders
    const canvas = within(canvasElement);
    await expect(canvas.getByText(/Testing custom field/)).toBeInTheDocument();
  },
};
