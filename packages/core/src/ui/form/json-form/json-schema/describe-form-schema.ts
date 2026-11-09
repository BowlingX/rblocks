import type { RJSFSchema, UiSchema } from '@rjsf/utils'

import * as z from 'zod'

import { keepNumberBounds } from '#schema/json-schema.js'
import { getOrCreate } from '#utils/get-or-create.js'

import { buildUiSchema } from './build-ui-schema.js'
import { transformJsonSchema } from './transform-json-schema.js'

/** The JSON and UI schema of a form. The UI schema can hold React nodes, such as enum labels, so it is not JSON-safe. */
export interface FormSchemaDescription {
  jsonSchema: RJSFSchema
  uiSchema: UiSchema
}

const described = new WeakMap<z.ZodType, FormSchemaDescription>()

function buildFormSchema(props: z.ZodType): FormSchemaDescription {
  const jsonSchema = z.toJSONSchema(props, {
    reused: 'ref',
    io: 'input',
    override: keepNumberBounds,
  }) as RJSFSchema
  delete jsonSchema.$schema

  const defs = jsonSchema.$defs as Record<string, RJSFSchema> | undefined
  transformJsonSchema(props, jsonSchema, defs)

  const uiSchema = buildUiSchema(props, jsonSchema)

  return { jsonSchema, uiSchema }
}

/** The JSON and UI schema of a zod schema, built once; later calls for the same schema share the result, so treat it as read-only. */
export function describeFormSchema(props: z.ZodType): FormSchemaDescription {
  return getOrCreate(described, props, () => buildFormSchema(props))
}
