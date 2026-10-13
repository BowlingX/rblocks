import type { RJSFSchema, UiSchema, ValidatorType } from '@rjsf/utils'

import * as z from 'zod'

import type { ComponentSchemaInput } from '#schema'

import { createZodRjsfValidator } from '../validator/zod-rjsf-validator.js'
import { buildUiSchema } from './build-ui-schema.js'
import { transformJsonSchema } from './transform-json-schema.js'

export interface ConvertedSchema {
  jsonSchema: RJSFSchema
  uiSchema: UiSchema
  validator: ValidatorType
}

export function componentSchemaToFormSchemaProps(schema: ComponentSchemaInput) {
  return createFormSchemaProps(schema.props)
}

const converted = new WeakMap<z.ZodType, ConvertedSchema>()

function convertFormSchema(props: z.ZodType): ConvertedSchema {
  const jsonSchema = z.toJSONSchema(props, {
    reused: 'ref',
    io: 'input',
  }) as RJSFSchema
  delete jsonSchema.$schema

  const defs = jsonSchema.$defs as Record<string, RJSFSchema> | undefined
  transformJsonSchema(props, jsonSchema, defs)

  const uiSchema = buildUiSchema(props, jsonSchema)
  const validator = createZodRjsfValidator(props)

  return { jsonSchema, uiSchema, validator }
}

/** Converts a zod schema for the JSON form once; later calls for the same schema share the result, so treat it as read-only. */
export function createFormSchemaProps(props: z.ZodType) {
  let result = converted.get(props)
  if (!result) {
    result = convertFormSchema(props)
    converted.set(props, result)
  }
  return result
}
