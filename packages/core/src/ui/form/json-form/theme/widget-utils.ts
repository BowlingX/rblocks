import type { ReactNode } from 'react'

import type { EnumOptionsType, RJSFSchema, StrictRJSFSchema } from '@rjsf/utils'

import type { EmptyValue } from '#ui/form/json-form/json-schema'

/** `ui:options` read by the text and textarea widgets. */
export interface TextWidgetOptions {
  mono?: boolean
  copy?: boolean
  emptyValue?: EmptyValue
}

export function resolveEmptyValue(value: EmptyValue | undefined) {
  if (!value) return
  if (value.type === 'null') return null
  if (value.type === 'value') return value.value
}

export function buildEnumItems<S extends StrictRJSFSchema = RJSFSchema>(
  enumOptions: EnumOptionsType<S>[] | undefined,
  enumDisabled: unknown[] | undefined,
  multiple: boolean | undefined,
  indexNullOption = false,
  descriptions?: readonly ReactNode[],
) {
  const disabledValues = new Set(
    Array.isArray(enumDisabled) ? enumDisabled : [],
  )
  return (
    enumOptions?.map(({ value, label }, index: number) => ({
      value: multiple
        ? value
        : value === null && !indexNullOption
          ? null
          : index.toString(),
      label: label,
      description: descriptions?.[index],
      disabled: disabledValues.has(value),
    })) || []
  )
}
