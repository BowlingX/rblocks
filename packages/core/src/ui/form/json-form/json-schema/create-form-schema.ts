import type { ValidatorType } from '@rjsf/utils'
import type * as z from 'zod'

import type { ComponentSchemaInput } from '#schema'

import { getOrCreate } from '#utils/get-or-create.js'

import { createZodRjsfValidator } from '../validator/zod-rjsf-validator.js'
import {
  type FormSchemaDescription,
  describeFormSchema,
} from './describe-form-schema.js'

export interface ConvertedSchema extends FormSchemaDescription {
  validator: ValidatorType
}

const converted = new WeakMap<z.ZodType, ConvertedSchema>()

export function componentSchemaToFormSchemaProps(schema: ComponentSchemaInput) {
  return createFormSchemaProps(schema.props)
}

/** Converts a zod schema for the JSON form once; later calls for the same schema share the result, so treat it as read-only. */
export function createFormSchemaProps(props: z.ZodType): ConvertedSchema {
  return getOrCreate(converted, props, () => ({
    ...describeFormSchema(props),
    validator: createZodRjsfValidator(props),
  }))
}
