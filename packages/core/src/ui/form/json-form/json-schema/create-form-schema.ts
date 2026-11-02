import type { RJSFSchema, UiSchema, ValidatorType } from '@rjsf/utils'

import * as z from 'zod'

import type { ComponentSchemaInput } from '#schema'

import { createZodRjsfValidator } from '../validator/zod-rjsf-validator.js'
import { buildUiSchema } from './build-ui-schema.js'
import { transformJsonSchema } from './transform-json-schema.js'

export interface FormSchemaDescription {
  jsonSchema: RJSFSchema
  uiSchema: UiSchema
}

export interface ConvertedSchema extends FormSchemaDescription {
  validator: ValidatorType
}

export function componentSchemaToFormSchemaProps(schema: ComponentSchemaInput) {
  return createFormSchemaProps(schema.props)
}

const described = new WeakMap<z.ZodType, FormSchemaDescription>()
const converted = new WeakMap<z.ZodType, ConvertedSchema>()

function cachedFor<T>(
  cache: WeakMap<z.ZodType, T>,
  props: z.ZodType,
  build: (props: z.ZodType) => T,
) {
  let result = cache.get(props)
  if (!result) {
    result = build(props)
    cache.set(props, result)
  }
  return result
}

function buildFormSchema(props: z.ZodType): FormSchemaDescription {
  const jsonSchema = z.toJSONSchema(props, {
    reused: 'ref',
    io: 'input',
  }) as RJSFSchema
  delete jsonSchema.$schema

  const defs = jsonSchema.$defs as Record<string, RJSFSchema> | undefined
  transformJsonSchema(props, jsonSchema, defs)

  const uiSchema = buildUiSchema(props, jsonSchema)

  return { jsonSchema, uiSchema }
}

function convertFormSchema(props: z.ZodType): ConvertedSchema {
  return {
    ...describeFormSchema(props),
    validator: createZodRjsfValidator(props),
  }
}

/** The JSON and UI schema of a zod schema, built once; later calls for the same schema share the result, so treat it as read-only. */
export function describeFormSchema(props: z.ZodType): FormSchemaDescription {
  return cachedFor(described, props, buildFormSchema)
}

/** Converts a zod schema for the JSON form once; later calls for the same schema share the result, so treat it as read-only. */
export function createFormSchemaProps(props: z.ZodType): ConvertedSchema {
  return cachedFor(converted, props, convertFormSchema)
}
