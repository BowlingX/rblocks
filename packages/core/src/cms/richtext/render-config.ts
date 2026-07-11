import type { ReactNode } from 'react'

import { getSchema, type Extensions } from '@tiptap/core'

import type { RichTextNodeClasses, SingleBlockConfig } from '#schema'

import { buildExtensions } from '#tiptap/extensions'
import {
  createAssetLinkPlaceholderRenderer,
  createAssetPlaceholderRenderer,
  createHeadingRenderer,
  createInlineSpanRenderer,
  createParagraphRenderer,
} from '#tiptap/renderers'

const baseExtensions = buildExtensions()
export const pmSchema = getSchema(baseExtensions)

// oxlint-disable-next-line typescript/no-explicit-any
export type RichTextRenderer = (ctx: any) => ReactNode

export type RichTextNodeMapping = Record<string, RichTextRenderer>
export type RichTextMarkMapping = Record<string, RichTextRenderer>

interface RenderConfig {
  extensions: Extensions
  nodeMapping: RichTextNodeMapping
  markMapping: RichTextMarkMapping
}

// TODO: Revisit the cache here (leaks)
const renderConfigCache = new Map<string, RenderConfig>()

export function getRenderConfig(
  nodeClasses?: RichTextNodeClasses | null,
  singleBlock?: SingleBlockConfig | null,
): RenderConfig {
  const key = JSON.stringify([nodeClasses ?? null, singleBlock ?? null])

  let config = renderConfigCache.get(key)
  if (config) {
    return config
  }

  config = {
    extensions: buildExtensions({ nodeClasses, singleBlock }),
    nodeMapping: {
      paragraph: createParagraphRenderer(nodeClasses?.paragraph),
      heading: createHeadingRenderer(nodeClasses?.heading),
      inlineSpan: createInlineSpanRenderer(nodeClasses?.inlineSpan),
      asset: createAssetPlaceholderRenderer(nodeClasses?.asset),
    },
    markMapping: {
      assetLink: createAssetLinkPlaceholderRenderer(nodeClasses?.assetLink),
    },
  }
  renderConfigCache.set(key, config)
  return config
}
