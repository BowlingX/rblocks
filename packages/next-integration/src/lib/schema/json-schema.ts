import type { RJSFSchema, UiSchema } from '@rjsf/utils'
import { z } from 'zod'
import { type ComponentSchemaInput, getFieldMeta, unwrapZodSchema } from './cms'

export interface ConvertedSchema {
  jsonSchema: RJSFSchema
  uiSchema: UiSchema
}

/**
 * Convert a CMS component's props schema to JSON Schema + RJSF UI Schema
 */
export function componentSchemaToJsonSchema(schema: ComponentSchemaInput) {
  const jsonSchema = z.toJSONSchema(schema.props) as RJSFSchema
  delete jsonSchema.$schema

  const uiSchema = buildUiSchema(schema.props)

  return { jsonSchema, uiSchema }
}

/**
 * Build RJSF UI Schema from Zod schema (recursively handles arrays and objects)
 */
function buildUiSchema(zodSchema: z.ZodTypeAny) {
  const uiSchema: UiSchema = {}

  // Unwrap any wrapper types (ZodDefault, ZodOptional, etc.)
  const unwrapped = unwrapZodSchema(zodSchema)

  // Handle object schemas
  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodTypeAny>

    for (const [key, fieldSchema] of Object.entries(shape)) {
      const fieldUi = buildFieldUiSchema(fieldSchema)
      if (Object.keys(fieldUi).length > 0) {
        uiSchema[key] = fieldUi
      }
    }
  }

  return uiSchema
}

/**
 * Build UI schema for a single field (recursively handles arrays and objects)
 */
function buildFieldUiSchema(zodField: z.ZodTypeAny) {
  const uiSchema: UiSchema = {}
  const meta = getFieldMeta(zodField)

  // Handle metadata if present
  if (meta) {
    // Title from label
    if (meta.label) {
      uiSchema['ui:title'] = meta.label
    }

    // Description
    if (meta.description) {
      uiSchema['ui:description'] = meta.description
    }

    if (meta.placeholder) {
      uiSchema['ui:placeholder'] = meta.placeholder
    }

    if ('enumNames' in meta && meta.enumNames) {
      uiSchema['ui:enumNames'] = meta.enumNames
    }

    // Widget-specific handling
    if ('widget' in meta) {
      if (meta.widget === 'textarea') {
        uiSchema['ui:widget'] = 'textarea'
      } else if (meta.widget === 'color') {
        uiSchema['ui:widget'] = 'ColorWidget'

        const options: UiSchema['ui:options'] = {}

        if ('presets' in meta && meta.presets) {
          options.presets = meta.presets
        }
        if ('presetsOnly' in meta && meta.presetsOnly === false) {
          options.presetsOnly = false
        }
        if ('format' in meta && meta.format) {
          options.format = meta.format
        }

        if (Object.keys(options).length > 0) {
          uiSchema['ui:options'] = options
        }
      } else if (meta.widget === 'radio') {
        uiSchema['ui:widget'] = 'RadioWidget'
      } else if (meta.widget === 'richtext') {
        // Use custom field (not widget) for full control over data type
        uiSchema['ui:field'] = 'RichTextField'

        // Pass richtext-specific options
        const options: UiSchema['ui:options'] = {}

        if ('nodeClasses' in meta && meta.nodeClasses) {
          options.nodeClasses = meta.nodeClasses
        }
        if ('singleBlock' in meta && meta.singleBlock) {
          options.singleBlock = meta.singleBlock
        }
        if ('toolbar' in meta && meta.toolbar) {
          options.toolbar = meta.toolbar
        }

        if (Object.keys(options).length > 0) {
          uiSchema['ui:options'] = options
        }

        // Don't recurse into richtext fields - they're handled by RichTextField widget
        // and have recursive ProseMirror schema that would cause infinite loops
        return uiSchema
      }
    }
  }

  // Unwrap any wrapper types (ZodDefault, ZodOptional, etc.) for structure traversal
  const unwrapped = unwrapZodSchema(zodField)

  // Handle array schemas - build UI schema for items
  if ('element' in unwrapped && unwrapped.element) {
    const itemsUi = buildFieldUiSchema(unwrapped.element as z.ZodTypeAny)

    // For arrays, the items UI schema goes under 'items'
    if (Object.keys(itemsUi).length > 0) {
      uiSchema.items = itemsUi
    }
  }

  // Handle object schemas - recurse into shape
  if ('shape' in unwrapped && unwrapped.shape) {
    const shape = unwrapped.shape as Record<string, z.ZodTypeAny>

    for (const [key, fieldSchema] of Object.entries(shape)) {
      const fieldUi = buildFieldUiSchema(fieldSchema)
      if (Object.keys(fieldUi).length > 0) {
        uiSchema[key] = fieldUi
      }
    }
  }

  return uiSchema
}
