import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type * as z from 'zod'

import { getFormSnapshot } from '@rblocks/core/internal/cms/renderer/props-cache.js'
import { describeFormSchema } from '@rblocks/core/internal/ui/form/json-form/json-schema/describe-form-schema.js'
import {
  localizeUiSchema,
  type ResolveFieldLabel,
} from '@rblocks/core/internal/ui/form/json-form/json-schema/ui-messages.js'
import { getOrCreate } from '@rblocks/core/internal/utils/get-or-create.js'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { InspectorForm, JsonValue } from '#protocol'

import { BridgeError } from '#transport'

import { type LabelOf, uiSchemaJson } from './ui-schema-json.js'

type Doc = PageDocument<SchemaRegistry>

type JsonObject = Record<string, JsonValue>

type UiSchema = ReturnType<typeof describeFormSchema>['uiSchema']

/** The language a form is described in. */
export interface FormLanguage {
  locale: string
  /** The text of a recorded label source; null keeps the English label. */
  resolve: ResolveFieldLabel
  label: LabelOf
}

const jsonSchemas = new WeakMap<z.ZodType, JsonObject>()

const uiSchemas = new WeakMap<z.ZodType, Map<string, Promise<JsonObject>>>()

/** `value` as JSON reads it back: without undefined, functions and anything else JSON cannot hold. */
export function asJson<T>(value: object): T {
  const text = JSON.stringify(value)
  return JSON.parse(text) as T
}

/** The props schema of a node with a form; null for slots, symbol references and components without a schema. */
export function nodeForm(doc: Doc, nodeId: string) {
  const type = doc.getNodeType(nodeId)
  if (!type) {
    throw new BridgeError({ code: 'not_found', message: `No node ${nodeId}` })
  }
  const schema = ownValue(doc.registry, type)
  return schema ? { type, schema } : null
}

/** {@link nodeForm}, answering `not_found` for a node without a form. */
export function requireNodeForm(doc: Doc, nodeId: string) {
  const form = nodeForm(doc, nodeId)
  if (!form) {
    throw new BridgeError({
      code: 'not_found',
      message: `${nodeId} has no form`,
    })
  }
  return form
}

/** The props of a node as JSON, richtext fields as placeholders. */
export function nodeValue(doc: Doc, nodeId: string): JsonObject {
  return asJson<JsonObject>(getFormSnapshot(doc.getNodeProps(nodeId)) ?? {})
}

function localizedUiSchema(
  props: z.ZodType,
  uiSchema: UiSchema,
  { locale, resolve, label }: FormLanguage,
) {
  const byLocale = getOrCreate(uiSchemas, props, () => new Map())
  return getOrCreate(byLocale, locale, () =>
    uiSchemaJson(localizeUiSchema(uiSchema, resolve), label),
  )
}

/** The form of a node in a language, its schemas described once per schema and language; null for a node without a form. */
export async function describeNode(
  doc: Doc,
  nodeId: string,
  language: FormLanguage,
): Promise<InspectorForm | null> {
  const form = nodeForm(doc, nodeId)
  if (!form) return null
  const { type, schema } = form
  const { jsonSchema, uiSchema } = describeFormSchema(schema.props)
  return {
    type,
    title: schema.displayLabel ?? type,
    jsonSchema: getOrCreate(jsonSchemas, schema.props, () =>
      asJson<JsonObject>(jsonSchema),
    ),
    uiSchema: await localizedUiSchema(schema.props, uiSchema, language),
    value: nodeValue(doc, nodeId),
  }
}
