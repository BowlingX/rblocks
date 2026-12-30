import { getSchema } from '@tiptap/core'

import type { RichTextFieldMeta, SingleBlockConfig } from '#schema/meta'

import {
  buildExtensions,
  resolveEnabledFeatures,
} from '../extensions/extensions.js'

export { buildExtensions, resolveEnabledFeatures }
export type { BuildExtensionsOptions } from '../extensions/extensions.js'
export { LINK_MARK_NAME, readLinkMarkAttrs } from '../extensions/link-mark.js'
export type { LinkMarkAttrs } from '../extensions/link-mark.js'
export {
  composeHref,
  isAllowedHref,
  LINK_KINDS,
  linkKindsFor,
  type LinkKind,
  type LinkMarkValue,
  linkMarkAttrsSchema,
  linkRel,
  type LinkTarget,
} from '../extensions/link-mark-schema.js'
export { ASSET_NODE_NAME } from '../extensions/asset-attrs.js'
export { hasProseMirrorContent } from '../json.js'
export { tableCellAttrsSchema } from '../table/cell-attrs-schema.js'
export { cellColors } from '../table/cell-color.js'
export { TABLE_NODE_NAME } from '../table/table-name.js'
export { isCodeLanguage } from '../renderers/code-language.js'
export {
  isTextAlignment,
  TEXT_ALIGNMENTS,
  type TextAlignment,
} from '../renderers/text-align.js'

/**
 * The heading levels the richtext schema accepts. A level outside this range
 * reaches the renderer as an unknown tag, and one containing a space throws out
 * of the static renderer, taking the published page with it.
 */
export const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const

export type HeadingLevel = (typeof HEADING_LEVELS)[number]

export interface FieldSchemaOptions {
  features?: RichTextFieldMeta['features']
  singleBlock?: SingleBlockConfig | undefined
}

export function buildFieldPmSchema(options: FieldSchemaOptions) {
  return getSchema(
    buildExtensions({
      features: resolveEnabledFeatures(options.features),
      ...(options.singleBlock ? { singleBlock: options.singleBlock } : {}),
    }),
  )
}
