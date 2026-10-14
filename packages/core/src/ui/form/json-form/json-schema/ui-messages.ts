import type { UiSchema } from '@rjsf/utils'
import type * as z from 'zod'

import {
  type FieldLabelSource,
  type FieldMessages,
  getFieldMessages,
} from '#schema/field-messages.js'
import { literalValues } from '#schema/schema-utils.js'

const TITLE_SOURCE = 'ui:titleSource'
const OPTION_SOURCES = 'ui:optionSources'

function recordSources(
  sources: Omit<FieldMessages, 'discriminator'> | undefined,
  values: () => readonly unknown[],
  uiSchema: UiSchema,
) {
  if (sources?.label) uiSchema[TITLE_SOURCE] = sources.label
  const options = sources?.options
  if (!options) return
  uiSchema[OPTION_SOURCES] = values().map((value) => {
    const key = String(value)
    return Object.hasOwn(options, key) ? options[key] : null
  })
}

/** Records where a form takes a field's label and option labels from. */
export function applyFieldMessages(zodField: z.ZodType, uiSchema: UiSchema) {
  recordSources(
    getFieldMessages(zodField),
    () => literalValues(zodField),
    uiSchema,
  )
}

/** Records where a form takes the labels of a discriminated union's discriminator and of its `values` from. */
export function applyDiscriminatorMessages(
  zodField: z.ZodType,
  values: readonly unknown[],
  uiSchema: UiSchema,
) {
  recordSources(
    getFieldMessages(zodField)?.discriminator,
    () => values,
    uiSchema,
  )
}

export type ResolveFieldLabel = (
  source: FieldLabelSource,
) => string | null | undefined

function localizeChild(value: unknown, resolve: ResolveFieldLabel): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => localizeChild(item, resolve))
  }
  return value && typeof value === 'object'
    ? localizeUiSchema(value as UiSchema, resolve)
    : value
}

/** Turns recorded label sources into `ui:title` and `ui:enumNames`; labels `resolve` cannot provide stay English. */
export function localizeUiSchema(
  uiSchema: UiSchema,
  resolve: ResolveFieldLabel,
): UiSchema {
  const {
    [TITLE_SOURCE]: title,
    [OPTION_SOURCES]: options,
    ...rest
  } = uiSchema as UiSchema & {
    [TITLE_SOURCE]?: FieldLabelSource
    [OPTION_SOURCES]?: (FieldLabelSource | null)[]
  }
  const localized: UiSchema = Object.fromEntries(
    Object.entries(rest).map(([key, value]) => [
      key,
      key.startsWith('ui:') ? value : localizeChild(value, resolve),
    ]),
  )
  const titleText = title && resolve(title)
  if (titleText) localized['ui:title'] = titleText
  if (options) {
    const names = (rest['ui:enumNames'] ?? []) as string[]
    localized['ui:enumNames'] = options.map(
      (source, index) => (source && resolve(source)) ?? names[index] ?? '',
    )
  }
  return localized
}
