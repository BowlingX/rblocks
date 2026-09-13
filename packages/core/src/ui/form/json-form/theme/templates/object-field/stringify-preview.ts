import { type StrictRJSFSchema, orderProperties } from '@rjsf/utils'

import { ITEM_ID_KEY } from '#yjs'

interface PreviewOptions {
  schema?: StrictRJSFSchema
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

export function stringifyPreview(data: unknown, options?: PreviewOptions) {
  if (!data || typeof data !== 'object') {
    return ''
  }

  const record = data as Record<string, unknown>
  const values = previewCandidateKeys(record, options).map((key) => record[key])

  const label = values.find(
    (value) => typeof value === 'string' && value !== '',
  )
  if (typeof label === 'string') {
    return label
  }

  const hasValue = values.some(
    (value) => value !== null && value !== undefined && value !== '',
  )
  return hasValue ? '{…}' : ''
}
