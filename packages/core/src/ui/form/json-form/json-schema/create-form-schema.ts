import type { RJSFSchema, UiSchema, ValidatorType } from '@rjsf/utils'

import { z } from 'zod'

import type { ComponentSchemaInput } from '#schema'

import { createZodRjsfValidator } from '../validator/zod-rjsf-validator.js'
import { buildUiSchema } from './build-ui-schema.js'
import { transformJsonSchema } from './transform-json-schema.js'

export interface ConvertedSchema {
  jsonSchema: RJSFSchema
  uiSchema: UiSchema
  validator: ValidatorType
}

export function componentSchemaToFormSchemaProps(
  schema: ComponentSchemaInput,
): ConvertedSchema {
  return createFormSchemaProps(schema.props)
}

export function createFormSchemaProps(props: z.ZodType) {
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
