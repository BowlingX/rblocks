import type * as z from 'zod'

import { getRichTextMetaFromFieldMeta } from '@rblocks/core/internal/cms/richtext/schema-meta.js'
import { getFieldMeta } from '@rblocks/core/internal/schema/field-meta.js'
import { getSchemaAtPath } from '@rblocks/core/internal/schema/schema-at-path.js'
import { getFieldTitle } from '@rblocks/core/internal/schema/unwrap.js'

import type { ValueFieldRef } from '#protocol'
import type { SiteSchemas } from '#site'

import { valueSchemaOf } from '#site/value-schema.js'
import { BridgeError } from '#transport'

import type { ToolField } from './tool-model.js'

/** What the editor of a richtext field adapts to, as the web's forms read it from the field. */
export interface RichtextFieldOptions extends ToolField {
  placeholder: string | null
  /** The field's title, the accessible name of its editor. */
  label: string | undefined
}

/** The options of the richtext field at an index path of `fields`; null where it names none. */
export function richtextFieldOptions(
  fields: z.ZodType,
  fieldPath: string,
): RichtextFieldOptions | null {
  const schema = getSchemaAtPath(fields, fieldPath)
  const meta = schema ? getFieldMeta(schema) : undefined
  if (!schema || meta?.widget !== 'richtext') return null
  const { singleBlock, features, assets, tables } =
    getRichTextMetaFromFieldMeta(meta)
  return {
    singleBlock: singleBlock ?? null,
    features,
    assets: assets ?? null,
    tables: tables ?? null,
    placeholder: meta.placeholder ?? null,
    label: getFieldTitle(schema),
  }
}

/** The richtext field `ref` names in the site's schemas; fails with `not_found` for a schema or path the site lacks. */
export function valueFieldOf(
  schemas: SiteSchemas,
  { schema, fieldPath }: ValueFieldRef,
): RichtextFieldOptions {
  const field = richtextFieldOptions(
    valueSchemaOf(schemas, schema).fields,
    fieldPath,
  )
  if (field) return field
  throw new BridgeError({
    code: 'not_found',
    message: `No richtext field ${fieldPath} in ${Object.values(schema).join(' ')}`,
  })
}
