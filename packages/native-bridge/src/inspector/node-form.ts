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
import { zodIssuesOf } from '@rblocks/core/schema'

import type { FormIssue, InspectorForm, JsonValue } from '#protocol'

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

interface DescribedSchema {
  jsonSchema: JsonObject
  uiSchema: UiSchema
  uiSchemas: Map<string, Promise<JsonObject>>
}

const describedSchemas = new WeakMap<z.ZodType, DescribedSchema>()

/** `value` as JSON reads it back: without undefined, functions and anything else JSON cannot hold. */
export function asJson<T>(value: object): T {
  const text = JSON.stringify(value)
  return JSON.parse(text) as T
}

function nodeForm(doc: Doc, nodeId: string) {
  const type = doc.getNodeType(nodeId)
  if (!type) {
    throw new BridgeError({ code: 'not_found', message: `No node ${nodeId}` })
  }
  const schema = ownValue(doc.registry, type)
  return schema ? { type, schema } : null
}

/** The issues of a node's props against its schema, refinements included. */
export function validateNode(
  doc: Doc,
  nodeId: string,
  value: Record<string, JsonValue>,
): FormIssue[] {
  const form = nodeForm(doc, nodeId)
  if (!form) {
    throw new BridgeError({
      code: 'not_found',
      message: `${nodeId} has no form`,
    })
  }
  return zodIssuesOf(form.schema.props, value)
}

/** The props of a node as JSON, richtext fields as placeholders. */
export function nodeValue(doc: Doc, nodeId: string): JsonObject {
  return asJson<JsonObject>(getFormSnapshot(doc.getNodeProps(nodeId)) ?? {})
}

/** Reads a node's props as {@link nodeValue} does, again only once its snapshot changed. */
export function nodeValueReader(doc: Doc, nodeId: string) {
  let snapshot: Record<string, unknown> | undefined
  let value: JsonObject = {}
  return () => {
    const next = getFormSnapshot(doc.getNodeProps(nodeId))
    if (next !== snapshot) {
      snapshot = next
      value = asJson<JsonObject>(next ?? {})
    }
    return value
  }
}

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

/** The form of a node in a language, its schemas described once per schema and language; null for a node without a form. */
export async function describeNode(
  doc: Doc,
  nodeId: string,
  language: FormLanguage,
): Promise<InspectorForm | null> {
  const form = nodeForm(doc, nodeId)
  if (!form) return null
  const { type, schema } = form
  const described = describedSchema(schema.props)
  return {
    type,
    title: schema.displayLabel ?? type,
    jsonSchema: described.jsonSchema,
    uiSchema: await localizedUiSchema(described, language),
    value: nodeValue(doc, nodeId),
  }
}
