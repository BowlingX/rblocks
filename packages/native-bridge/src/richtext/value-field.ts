import type { CollectionRegistry } from '@rblocks/core/schema'

import { getRichTextMetaFromFieldMeta } from '@rblocks/core/internal/cms/richtext/schema-meta.js'
import { getFieldMeta } from '@rblocks/core/internal/schema/field-meta.js'
import { getSchemaAtPath } from '@rblocks/core/internal/schema/schema-at-path.js'
import { getFieldTitle } from '@rblocks/core/internal/schema/unwrap.js'
import { ownValue } from '@rblocks/core/internal/utils/own-value.js'

import type { ValueFieldRef } from '#protocol'

import { BridgeError } from '#transport'

import type { ToolField } from './tool-model.js'

/** What the editor of an item's richtext field adapts to, as the web's item form reads it from the field. */
export interface ValueField extends ToolField {
  placeholder: string | null
  /** The field's title, the accessible name of its editor. */
  label: string | undefined
}

/** The richtext field `ref` names in `collections`; fails with `not_found` for another collection or path. */
export function valueFieldOf(
  collections: CollectionRegistry | undefined,
  { collection, fieldPath }: ValueFieldRef,
): ValueField {
  const fields = collections && ownValue(collections, collection)?.fields
  const schema = fields ? getSchemaAtPath(fields, fieldPath) : null
  const meta = schema ? getFieldMeta(schema) : undefined
  if (!schema || meta?.widget !== 'richtext') {
    throw new BridgeError({
      code: 'not_found',
      message: `No richtext field ${fieldPath} in ${collection}`,
    })
  }
  const { singleBlock, features, assets } = getRichTextMetaFromFieldMeta(meta)
  return {
    singleBlock: singleBlock ?? null,
    features,
    assets: assets ?? null,
    placeholder: meta.placeholder ?? null,
    label: getFieldTitle(schema),
  }
}
