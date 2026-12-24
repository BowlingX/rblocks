import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type * as Y from 'yjs'
import type * as z from 'zod'

import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { FormTarget } from '#protocol'

import { BridgeError } from '#transport'

type Values = Record<string, unknown>

/** The open document and the types a site's documents can have. */
export interface FormDocument {
  doc: PageDocument<SchemaRegistry>
  documentTypes?: DocumentTypeRegistry | undefined
}

/** The schema of a form's values, with the type and title that name it. */
export interface FormSchema {
  type: string
  title: string
  schema: z.ZodType
}

/** Where the document holds a form's values. */
export interface FormValues {
  /** The values, live; null while the document holds none. */
  read: () => Values | null
  /** As `read`, starting a record where the document's properties have none. */
  write: () => Values | null
  /** Hears every change but the edits inside richtext fields. */
  observe: (changed: () => void) => () => void
}

/** What tells one form of a document from another. */
export function targetKey(target: FormTarget) {
  return target.kind === 'node' ? `node:${target.nodeId}` : target.kind
}

function nodeSchema({ doc }: FormDocument, nodeId: string): FormSchema | null {
  const type = doc.getNodeType(nodeId)
  if (!type) {
    throw new BridgeError({ code: 'not_found', message: `No node ${nodeId}` })
  }
  const component = ownValue(doc.registry, type)
  if (!component) return null
  return {
    type,
    title: component.displayLabel ?? type,
    schema: component.props,
  }
}

function documentSchema({
  doc,
  documentTypes,
}: FormDocument): FormSchema | null {
  const type = doc.getDocType()
  const definition = type && ownValue(documentTypes, type)
  if (!definition) return null
  return {
    type,
    title: definition.displayLabel ?? type,
    schema: definition.meta,
  }
}

/** The schema of a form; null for a node or document without one, and `not_found` for a node that is gone. */
export function formSchemaOf(
  document: FormDocument,
  target: FormTarget,
): FormSchema | null {
  return target.kind === 'node'
    ? nodeSchema(document, target.nodeId)
    : documentSchema(document)
}

function nodeValues({ doc }: FormDocument, nodeId: string): FormValues {
  const props = () => doc.getNodeProps(nodeId) as Values | null
  return {
    read: props,
    write: props,
    observe(changed) {
      doc.tree.observeNode(nodeId, changed)
      return () => doc.tree.unobserveNode(nodeId, changed)
    },
  }
}

export function isRichtextNode(type: object) {
  return 'toDOM' in type
}

function documentValues({ doc }: FormDocument): FormValues {
  return {
    read: () => (doc.getMetaFields() ? doc.getMetaFieldsProxy() : null),
    write: () => doc.getMetaFieldsProxy(),
    observe(changed) {
      const heard = (events: Y.YEvent<Y.AbstractType<unknown>>[]) => {
        if (events.some(({ target }) => !isRichtextNode(target))) changed()
      }
      const meta = doc.getMeta()
      meta.observeDeep(heard)
      return () => meta.unobserveDeep(heard)
    },
  }
}

/** The values of a form; a node that is gone reads as null. */
export function formValuesOf(
  document: FormDocument,
  target: FormTarget,
): FormValues {
  return target.kind === 'node'
    ? nodeValues(document, target.nodeId)
    : documentValues(document)
}
