import type * as z from 'zod'

import type {
  CMSFieldMeta,
  RichTextAssetsMeta,
  RichTextFieldMeta,
  RichTextNodeClasses,
  SingleBlockConfig,
} from '#schema'

import { getFieldMeta } from '#schema/schema-utils.js'
import { isProseMirrorJson } from '#tiptap/json.js'

import type { RichTextRenderFn } from './process-props.js'

import { renderRichTextJsonToReact } from './render-to-react.js'

interface RichTextMeta {
  nodeClasses?: RichTextNodeClasses
  singleBlock?: SingleBlockConfig
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta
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
  const { nodeClasses, singleBlock } = getRichTextMetaFromSchema(fieldSchema)
  return renderRichTextJsonToReact(value, undefined, nodeClasses, singleBlock)
}
