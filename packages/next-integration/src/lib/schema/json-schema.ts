import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import { z } from 'zod';
import { type ComponentSchemaInput, cms } from './cms';

// =============================================================================
// Convert CMS component schema to JSON Schema + UI Schema
// =============================================================================

export interface ConvertedSchema {
  jsonSchema: RJSFSchema;
  uiSchema: UiSchema;
}

/**
 * Convert a CMS component's props schema to JSON Schema + RJSF UI Schema
 */
export function componentSchemaToJsonSchema(
  schema: ComponentSchemaInput,
): ConvertedSchema {
  const jsonSchema = z.toJSONSchema(schema.props) as RJSFSchema;
  delete jsonSchema.$schema;

  // Post-process JSON Schema to simplify richtext fields
  // Richtext fields generate complex $ref schemas, but we need simple string types
  // so RJSF uses our RichTextWidget instead of rendering nested object forms
  simplifyRichTextFields(jsonSchema, schema.props);

  const uiSchema = buildUiSchema(schema.props);

  return { jsonSchema, uiSchema };
}

/**
 * Simplify richtext fields in JSON Schema to use string type.
 * This is necessary because z.lazy() generates $ref schemas that RJSF
 * expands into nested object forms, ignoring the ui:widget.
 */
function simplifyRichTextFields(
  jsonSchema: RJSFSchema,
  zodSchema: z.ZodObject<z.ZodRawShape>,
): void {
  const shape = zodSchema.shape;
  const properties = jsonSchema.properties;

  if (!properties) return;

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const meta = cms.get(fieldSchema as z.ZodTypeAny);

    if (meta && 'widget' in meta && meta.widget === 'richtext') {
      // Replace the complex $ref schema with a simple string type
      // The actual data is handled by Y.XmlFragment, not JSON
      properties[key] = { type: 'string' };
    }
  }

  // Clean up unused $defs if all richtext fields were simplified
  if (jsonSchema.$defs) {
    const hasRefs = JSON.stringify(properties).includes('$ref');
    if (!hasRefs) {
      delete jsonSchema.$defs;
    }
  }
}

/**
 * Build RJSF UI Schema from Zod object schema
 */
function buildUiSchema(zodSchema: z.ZodObject<z.ZodRawShape>): UiSchema {
  const uiSchema: UiSchema = {};
  const shape = zodSchema.shape;

  for (const [key, fieldSchema] of Object.entries(shape)) {
    const fieldUi = buildFieldUiSchema(fieldSchema as z.ZodTypeAny);
    if (Object.keys(fieldUi).length > 0) {
      uiSchema[key] = fieldUi;
    }
  }

  return uiSchema;
}

/**
 * Build UI schema for a single field
 */
function buildFieldUiSchema(zodField: z.ZodTypeAny): UiSchema {
  const uiSchema: UiSchema = {};
  const meta = cms.get(zodField);

  if (!meta) return uiSchema;

  // Title from label
  if (meta.label) {
    uiSchema['ui:title'] = meta.label;
  }

  // Description
  if (meta.description) {
    uiSchema['ui:description'] = meta.description;
  }

  // Widget-specific handling
  if ('widget' in meta) {
    if (meta.widget === 'textarea') {
      uiSchema['ui:widget'] = 'textarea';
    } else if (meta.widget === 'richtext') {
      uiSchema['ui:widget'] = 'RichTextWidget';

      // Pass richtext-specific options
      const options: UiSchema['ui:options'] = {};

      if ('nodeClasses' in meta && meta.nodeClasses) {
        options.nodeClasses = meta.nodeClasses;
      }
      if ('singleBlock' in meta && meta.singleBlock) {
        options.singleBlock = meta.singleBlock;
      }
      if ('toolbar' in meta && meta.toolbar) {
        options.toolbar = meta.toolbar;
      }

      if (Object.keys(options).length > 0) {
        uiSchema['ui:options'] = options;
      }
    }
  }

  return uiSchema;
}
