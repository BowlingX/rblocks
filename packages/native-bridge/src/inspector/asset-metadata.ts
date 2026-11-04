import type * as z from 'zod'

import { zodIssuesOf } from '@rblocks/core/schema'

import type { FormIssue, JsonValue } from '#protocol'

import { describeSchemaForm, type FormLanguage } from './component-form.js'

/**
 * The form of the site's own asset metadata in a language, as the asset edit
 * form shows it beside the built-in fields; null when the site defines none.
 */
export function describeAssetMetadata(
  schema: z.ZodType | undefined,
  language: FormLanguage,
) {
  return schema ? describeSchemaForm(schema, language) : Promise.resolve(null)
}

/** The issues of an asset's own metadata, refinements included; none when the site defines no schema. */
export function validateAssetMetadata(
  schema: z.ZodType | undefined,
  value: Record<string, JsonValue>,
): FormIssue[] {
  return schema ? zodIssuesOf(schema, value) : []
}
