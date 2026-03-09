import type { EnumOptionsType, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'
import type { EmptyValue } from '../json-schema'

export function resolveEmptyValue(
  value: EmptyValue | undefined,
): null | undefined {
  if (!value) return undefined
  return value.type === 'null' ? null : undefined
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
