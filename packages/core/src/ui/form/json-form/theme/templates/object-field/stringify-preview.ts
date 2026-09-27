import {
  type GenericObjectType,
  type StrictRJSFSchema,
  optionsList,
  orderProperties,
} from '@rjsf/utils'

import { ITEM_ID_KEY } from '#yjs/proxy/types.js'

interface PreviewOptions {
  schema?: StrictRJSFSchema
  uiSchema?: GenericObjectType
  previewField?: unknown
}

function previewCandidateKeys(
  data: Record<string, unknown>,
  { schema, previewField }: PreviewOptions = {},
) {
  const keys = Object.keys(data).filter((key) => key !== ITEM_ID_KEY)
  const order = [previewField, ...Object.keys(schema?.properties ?? {})].filter(
    (key): key is string => typeof key === 'string' && key !== '*',
  )
  return orderProperties(keys, [...new Set(order), '*'])
}

function optionLabel(
  key: string,
  value: string,
  { schema, uiSchema }: PreviewOptions = {},
) {
  const property = schema?.properties?.[key]
  if (typeof property !== 'object' || !property.enum) return value
  const options = optionsList(property, uiSchema?.[key])
  return options?.find((option) => option.value === value)?.label ?? value
}

export function stringifyPreview(data: unknown, options?: PreviewOptions) {
  if (!data || typeof data !== 'object') {
    return ''
  }

  const record = data as Record<string, unknown>
  const keys = previewCandidateKeys(record, options)

  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value !== '') {
      return optionLabel(key, value, options)
    }
  }

  const hasValue = keys.some((key) => (record[key] ?? '') !== '')
  return hasValue ? '{…}' : ''
}
