import type { MessageDescriptor } from 'react-intl'

import { schemaSideStore } from './schema-utils.js'

/** A collection field whose label, or the label of its `option`, the editor's collections provide. */
export interface CollectionLabel {
  collection: string
  field: string
  option?: string
}

/** A document type's label, or the label of one of its meta fields or of a field's `option`, from the editor's document types. */
export interface DocumentTypeLabel {
  documentType: string
  field?: string
  option?: string
}

export type SchemaFieldLabel = CollectionLabel | DocumentTypeLabel

export type FieldLabelSource = MessageDescriptor | SchemaFieldLabel

type LabelSources = {
  label?: FieldLabelSource
  options?: Readonly<Record<string, FieldLabelSource>>
}

/** Where a form takes a field's label and option labels from; exports keep the English `label`. */
export interface FieldMessages extends LabelSources {
  /** The labels of a discriminated union's discriminator and its values. */
  discriminator?: LabelSources
}

export const isSchemaFieldLabel = (
  source: FieldLabelSource,
): source is SchemaFieldLabel =>
  'collection' in source || 'documentType' in source

const store = schemaSideStore<FieldMessages>()

export const withFieldMessages = store.set
export const getFieldMessages = store.get
