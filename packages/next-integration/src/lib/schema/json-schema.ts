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
  const uiSchema = buildUiSchema(schema.props);

  return { jsonSchema, uiSchema };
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

  // Text field specific
  if ('widget' in meta) {
    if (meta.widget === 'textarea') {
      uiSchema['ui:widget'] = 'textarea';
    }
  }

  return uiSchema;
}
