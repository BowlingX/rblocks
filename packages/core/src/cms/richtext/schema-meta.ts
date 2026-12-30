import type * as z from 'zod'

import type {
  CMSFieldMeta,
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextNodeClasses,
  RichTextTablesMeta,
  SingleBlockConfig,
} from '#schema'

import { getFieldMeta } from '#schema/field-meta.js'
import { isProseMirrorJson } from '#tiptap/json.js'

import type { RichTextRenderFn } from './process-props.js'

import { renderFieldRichText } from './render-to-react.js'

interface RichTextMeta {
  nodeClasses?: RichTextNodeClasses
  singleBlock?: SingleBlockConfig
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta
  tables?: RichTextTablesMeta
}

export function getRichTextMetaFromFieldMeta(
  meta: CMSFieldMeta | null | undefined,
): RichTextMeta {
  if (meta?.widget !== 'richtext') return {}
  return {
    nodeClasses: meta.nodeClasses,
    singleBlock: meta.singleBlock,
    features: meta.features,
    assets: meta.assets,
    tables: meta.tables,
  }
}

export function getRichTextMetaFromSchema(schema: z.ZodType | undefined) {
  return getRichTextMetaFromFieldMeta(schema && getFieldMeta(schema))
}

export const renderStaticRichText: RichTextRenderFn = (
  value,
  _fieldPath,
  fieldSchema,
) => {
  if (!isProseMirrorJson(value)) return
  return renderFieldRichText(value, getRichTextMetaFromSchema(fieldSchema))
}
