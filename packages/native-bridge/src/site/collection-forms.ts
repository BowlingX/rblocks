import type { CollectionSchema } from '@rblocks/core/schema'

import { withFormDefaults } from '@rblocks/core/internal/ui/form/json-form/form-defaults.js'
import { createFormSchemaProps } from '@rblocks/core/internal/ui/form/json-form/json-schema/create-form-schema.js'
import { formIssuesOf } from '@rblocks/core/schema'

import type { FormIssue, JsonValue } from '#protocol'

import {
  describeSchemaForm,
  type FormLanguage,
} from '../inspector/component-form.js'
import { asJson } from '../inspector/ui-schema-json.js'

type JsonObject = Record<string, JsonValue>

/** An item form of `collection` as `collections.describeForm` answers it, English by default. */
export function describeCollectionForm(
  collection: CollectionSchema,
  language?: FormLanguage,
) {
  return describeSchemaForm(collection.fields, language)
}

/** A stored item's value with the form's defaults filled in, or a new item's (null) with the collection's defaults too. */
export function collectionDefaults(
  collection: CollectionSchema,
  value: JsonObject | null,
): JsonObject {
  return asJson(
    withFormDefaults(
      createFormSchemaProps(collection.fields),
      value ?? collection.defaultValues?.() ?? {},
    ),
  )
}

/** The issues of an item's value, and the parsed value a save writes when it has none. */
export function parseItem(
  collection: CollectionSchema,
  value: JsonObject,
): { issues: FormIssue[]; data: JsonObject | null } {
  const parsed = collection.fields.safeParse(value)
  return parsed.success
    ? { issues: [], data: asJson(parsed.data) }
    : {
        issues: formIssuesOf(collection.fields, parsed.error.issues),
        data: null,
      }
}
