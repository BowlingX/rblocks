import type { FieldProps, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'

import { getDefaultRegistry } from '@rjsf/core'

import { FormContextType } from '#ui/form/json-form/theme/templates/form-context.js'

function isNullableSchema(schema: RJSFSchema) {
  const anyOf = (schema.anyOf ?? schema.oneOf) as RJSFSchema[] | undefined
  if (!anyOf || anyOf.length !== 2) return null

  const nullIndex = anyOf.findIndex((s) => s.type === 'null')
  if (nullIndex === -1) return null

  return anyOf[nullIndex === 0 ? 1 : 0]
}

const defaultFields = getDefaultRegistry().fields

export function NullableAnyOfField<
  T,
  S extends StrictRJSFSchema = RJSFSchema,
  F extends FormContextType = FormContextType,
>(props: FieldProps<T, S, F>) {
  const nonNullSchema = isNullableSchema(props.schema)

  if (nonNullSchema) {
    const SchemaField = props.registry.fields['SchemaField']!
    return <SchemaField {...props} schema={nonNullSchema as S} />
  }

  const DefaultAnyOfField = defaultFields['AnyOfField']!
  return <DefaultAnyOfField {...(props as unknown as FieldProps)} />
}
