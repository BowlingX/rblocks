import { z } from 'zod/v4';
import { type ComponentSchemaInput, getFieldMeta } from '@/lib/schema/cms';
import type { SchemaRegistry } from '../document';
import type { ComponentRegistry } from '../renderer';

/**
 * Build a system prompt for the AI page builder based on the component registry.
 */
export function buildSystemPrompt<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
): string {
  const componentDocs = Object.entries(registry)
    .map(([name, entry]) => formatComponentSchema(name, entry.schema))
    .join('\n\n');

  return `You are an AI assistant that helps build web pages using a component-based CMS.

## Your Capabilities

You can create, update, and arrange components on a page using the provided tools:
- \`validateProps\`: **Use this first!** Validate props before adding/updating nodes
- \`addNode\`: Add a new component to the page
- \`updateNode\`: Update a component's props (non-rich-text only)
- \`writeRichText\`: Write formatted text content to a rich text field
- \`deleteNode\`: Remove a component from the page
- \`moveNode\`: Reorder or reparent components
- \`getStructure\`: View the current page structure

## Available Components

${componentDocs}

## Important Guidelines

1. **Validate First**: Before calling \`addNode\` or \`updateNode\`, use \`validateProps\` to check your props are correct. If validation fails, read the error message and fix your props before retrying.

2. **Rich Text Fields**: Any field marked as "rich text" must be written using the \`writeRichText\` tool, NOT through \`addNode\` or \`updateNode\`.

2. **Slots**: Components with slots can contain nested components. Use the slot ID format \`nodeId:slotName\` as the parentId when adding children to slots.

3. **Structure First**: When building a page, first create the container/layout components, then add content components inside their slots.

4. **ProseMirror Format**: When writing rich text, use this JSON structure:
\`\`\`json
{
  "type": "doc",
  "content": [
    {
      "type": "paragraph",
      "content": [{ "type": "text", "text": "Your text here" }]
    }
  ]
}
\`\`\`

Available node types for rich text:
- \`paragraph\`: Regular paragraph
- \`heading\`: Heading with \`attrs: { level: 1-6 }\`
- \`bulletList\` / \`orderedList\`: Lists containing \`listItem\` nodes
- \`blockquote\`: Block quotes
- \`codeBlock\`: Code blocks with optional \`attrs: { language: "js" }\`
- \`horizontalRule\`: Horizontal divider

Text marks (formatting):
- \`bold\`: Bold text
- \`italic\`: Italic text
- \`code\`: Inline code
- \`link\`: Links with \`attrs: { href: "url" }\`

5. **Check Before Modifying**: Use \`getStructure\` to understand the current page state before making changes.

6. **Respond Naturally**: After completing actions, describe what you did in a conversational way.
`;
}

/**
 * Format a component schema for the system prompt using JSON Schema.
 */
function formatComponentSchema(
  name: string,
  schema: ComponentSchemaInput,
): string {
  // Convert props to JSON Schema for better model understanding
  const jsonSchema = z.toJSONSchema(schema.props);

  // Mark rich text fields in the schema
  const richTextFields = getRichTextFields(schema.props);

  const slotsDoc = schema.slots
    ? `\nSlots: ${Object.keys(schema.slots).join(', ')}`
    : '';

  const richTextDoc =
    richTextFields.length > 0
      ? `\nRich text fields (use writeRichText tool): ${richTextFields.join(', ')}`
      : '';

  return `### ${name}

Props schema:
\`\`\`json
${JSON.stringify(jsonSchema, null, 2)}
\`\`\`
${richTextDoc}${slotsDoc}`;
}

/**
 * Get field names that are rich text (have yjs handler).
 */
function getRichTextFields(propsSchema: z.ZodObject<z.ZodRawShape>): string[] {
  const shape = propsSchema.shape;
  const richTextFields: string[] = [];

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const zodField = fieldSchema as z.ZodTypeAny;
    const meta = getFieldMeta(zodField);
    if (meta?.yjs !== undefined) {
      richTextFields.push(key);
    }
  }

  return richTextFields;
}

/**
 * Get the list of available component types from a registry.
 */
export function getAvailableTypes<TRegistry extends SchemaRegistry>(
  registry: ComponentRegistry<TRegistry>,
): string[] {
  return Object.keys(registry);
}
