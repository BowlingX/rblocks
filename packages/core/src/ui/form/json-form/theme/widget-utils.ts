import type { EnumOptionsType, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'

import type { EmptyValue } from '#ui/form/json-form/json-schema.js'

export function resolveEmptyValue(value: EmptyValue | undefined): unknown {
  if (!value) return undefined
  if (value.type === 'null') return null
  if (value.type === 'value') return value.value
  return undefined
}

export function buildEnumItems<S extends StrictRJSFSchema = RJSFSchema>(
  enumOptions: EnumOptionsType<S>[] | undefined,
  enumDisabled: unknown[] | undefined,
  multiple: boolean | undefined,
) {
  return (
    enumOptions?.map(({ value, label }, index: number) => ({
      value: multiple ? value : value === null ? null : index.toString(),
      label: label,
      disabled: Array.isArray(enumDisabled) && enumDisabled.includes(value),
    })) || []
  )
}
