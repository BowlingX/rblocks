import type { z } from 'zod'

import {
  type RichTextAssetsMeta,
  type RichTextFieldMeta,
  type RichTextNodeClasses,
  type SingleBlockConfig,
  getFieldMeta,
} from '#schema'
import { isProseMirrorJson } from '#tiptap/json.js'

import type { RichTextRenderFn } from './process-props.js'

import { renderRichTextJsonToReact } from './render-to-react.js'

export function getRichTextMetaFromSchema(schema: z.ZodType | undefined): {
  nodeClasses?: RichTextNodeClasses
  singleBlock?: SingleBlockConfig
  features?: RichTextFieldMeta['features']
  assets?: RichTextAssetsMeta
} {
  if (!schema) return {}
  const meta = getFieldMeta(schema)
  if (meta?.widget === 'richtext') {
    return {
      nodeClasses: meta.nodeClasses,
      singleBlock: meta.singleBlock,
      features: meta.features,
      assets: meta.assets,
    }
  }
  return {}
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
