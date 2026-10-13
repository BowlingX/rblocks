import type { MessageDescriptor } from 'react-intl'

import { schemaSideStore } from './schema-utils.js'

/** A collection field whose label, or the label of its `option`, the editor's collections provide. */
export interface CollectionLabel {
  collection: string
  field: string
  option?: string
}

export type FieldLabelSource = MessageDescriptor | CollectionLabel

/** Where a form takes a field's label and option labels from; exports keep the English `label`. */
export interface FieldMessages {
  label?: FieldLabelSource
  options?: Readonly<Record<string, FieldLabelSource>>
}

export const isCollectionLabel = (
  source: FieldLabelSource,
): source is CollectionLabel => 'collection' in source

const store = schemaSideStore<FieldMessages>()

export const withFieldMessages = store.set
export const getFieldMessages = store.get
