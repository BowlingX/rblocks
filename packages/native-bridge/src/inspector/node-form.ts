import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { ownValue } from '@rblocks/core/internal/utils/own-value.js'
import { zodIssuesOf } from '@rblocks/core/schema'

import type { FormIssue, InspectorForm, JsonValue } from '#protocol'

import { BridgeError } from '#transport'

import { describeComponentForm, type FormLanguage } from './component-form.js'
import { previewedFormSnapshot } from './richtext-preview.js'
import { asJson } from './ui-schema-json.js'

type Doc = PageDocument<SchemaRegistry>

type JsonObject = Record<string, JsonValue>

function nodeType(doc: Doc, nodeId: string) {
  const type = doc.getNodeType(nodeId)
  if (!type) {
    throw new BridgeError({ code: 'not_found', message: `No node ${nodeId}` })
  }
  return type
}

/** The issues of a node's props against its schema, refinements included. */
export function validateNode(
  doc: Doc,
  nodeId: string,
  value: Record<string, JsonValue>,
): FormIssue[] {
  const schema = ownValue(doc.registry, nodeType(doc, nodeId))
  if (!schema) {
    throw new BridgeError({
      code: 'not_found',
      message: `${nodeId} has no form`,
    })
  }
  return zodIssuesOf(schema.props, value)
}

/** The props of a node as JSON, each richtext field as a placeholder with the start of its text. */
export function nodeValue(doc: Doc, nodeId: string): JsonObject {
  return asJson<JsonObject>(
    previewedFormSnapshot(doc.getNodeProps(nodeId)) ?? {},
  )
}

/** Reads a node's props as {@link nodeValue} does, again only once its snapshot changed. */
export function nodeValueReader(doc: Doc, nodeId: string) {
  let snapshot: Record<string, unknown> | undefined
  let value: JsonObject = {}
  return () => {
    const next = previewedFormSnapshot(doc.getNodeProps(nodeId))
    if (next !== snapshot) {
      snapshot = next
      value = asJson<JsonObject>(next ?? {})
    }
    return value
  }
}

/** The form of a node in a language, its schemas described once per schema and language; null for a node without a form. */
export async function describeNode(
  doc: Doc,
  nodeId: string,
  language: FormLanguage,
): Promise<InspectorForm | null> {
  const form = await describeComponentForm(
    doc.registry,
    nodeType(doc, nodeId),
    language,
  )
  return form && { ...form, value: nodeValue(doc, nodeId) }
}
