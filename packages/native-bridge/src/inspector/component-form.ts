import type { SchemaRegistry } from '@rblocks/core/cms'
import type * as z from 'zod'

import { describeFormSchema } from '@rblocks/core/internal/ui/form/json-form/json-schema/describe-form-schema.js'
import {
  localizeUiSchema,
  type ResolveFieldLabel,
} from '@rblocks/core/internal/ui/form/json-form/json-schema/ui-messages.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { InspectorForm, JsonValue } from '#protocol'

import { labelOf } from '#render'

import { asJson, type LabelOf, uiSchemaJson } from './ui-schema-json.js'

type JsonObject = Record<string, JsonValue>

type UiSchema = ReturnType<typeof describeFormSchema>['uiSchema']

/** The language a form is described in. */
export interface FormLanguage {
  locale: string
  /** The text of a recorded label source; null keeps the English label. */
  resolve: ResolveFieldLabel
  label: LabelOf
}

/** A component's form as `inspector.describe` answers it, without the value of a node. */
export type ComponentForm = Omit<InspectorForm, 'value'>

interface DescribedSchema {
  jsonSchema: JsonObject
  uiSchema: UiSchema
  uiSchemas: Map<string, Promise<JsonObject>>
}

const ENGLISH: FormLanguage = {
  locale: 'en',
  resolve: () => null,
  label: labelOf,
}

const describedSchemas = new WeakMap<z.ZodType, DescribedSchema>()

function describedSchema(props: z.ZodType) {
  return getOrCreate(describedSchemas, props, () => {
    const { jsonSchema, uiSchema } = describeFormSchema(props)
    return {
      jsonSchema: asJson<JsonObject>(jsonSchema),
      uiSchema,
      uiSchemas: new Map(),
    }
  })
}

function localizedUiSchema(
  { uiSchema, uiSchemas }: DescribedSchema,
  { locale, resolve, label }: FormLanguage,
) {
  return getOrCreate(uiSchemas, locale, () =>
    uiSchemaJson(localizeUiSchema(uiSchema, resolve), label),
  )
}

/**
 * The form of a component type as `inspector.describe` describes it, without
 * a document or a native session: its JSON schema and its UI schema in a
 * language, English by default, each described once per schema and language.
 * Null for a type the registry does not hold.
 */
export async function describeComponentForm(
  registry: SchemaRegistry,
  type: string,
  language: FormLanguage = ENGLISH,
): Promise<ComponentForm | null> {
  const schema = ownValue(registry, type)
  if (!schema) return null
  return {
    type,
    title: schema.displayLabel ?? type,
    ...(await describeSchemaForm(schema.props, language)),
  }
}

/**
 * The JSON schema and the UI schema in a language of a zod schema, each
 * described once per schema and language.
 */
export async function describeSchemaForm(
  schema: z.ZodType,
  language: FormLanguage = ENGLISH,
): Promise<Pick<ComponentForm, 'jsonSchema' | 'uiSchema'>> {
  const described = describedSchema(schema)
  return {
    jsonSchema: described.jsonSchema,
    uiSchema: await localizedUiSchema(described, language),
  }
}
