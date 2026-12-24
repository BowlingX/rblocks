import { withFormDefaults } from '@rblocks/core/internal/ui/form/json-form/form-defaults.js'
import { createFormSchemaProps } from '@rblocks/core/internal/ui/form/json-form/json-schema/create-form-schema.js'
import { formIssuesOf } from '@rblocks/core/schema'

import type { FormIssue, JsonObject } from '#protocol'

import type { ValueSchema } from './value-schema.js'

import {
  describeSchemaForm,
  type FormLanguage,
} from '../inspector/component-form.js'
import { asJson } from '../inspector/ui-schema-json.js'

/** The form of a value as `forms.describe` answers it, English by default. */
export function describeValueForm(
  { fields }: ValueSchema,
  language?: FormLanguage,
) {
  return describeSchemaForm(fields, language)
}

/** A stored value with the form's defaults filled in, or a new one (null) with its schema's defaults too. */
export function valueDefaults(
  { fields, defaults }: ValueSchema,
  value: JsonObject | null,
): JsonObject {
  return asJson(
    withFormDefaults(
      createFormSchemaProps(fields),
      value ?? defaults?.() ?? {},
    ),
  )
}

/** The issues of a value, and what a save writes when it has none. */
export function parseValue(
  { fields, storesParsed }: ValueSchema,
  value: JsonObject,
): { issues: FormIssue[]; data: JsonObject | null } {
  const parsed = fields.safeParse(value)
  return parsed.success
    ? { issues: [], data: storesParsed ? asJson(parsed.data as object) : value }
    : { issues: formIssuesOf(fields, parsed.error.issues), data: null }
}
