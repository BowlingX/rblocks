import type { ReactNode } from 'react'

import type { Schema } from '@tiptap/pm/model'

import { getSchema, type Extensions } from '@tiptap/core'

import type { RichTextNodeClasses, SingleBlockConfig } from '#schema'

import { buildExtensions } from '#tiptap/extensions'
import {
  createAssetPlaceholderRenderer,
  createHeadingRenderer,
  createInlineSpanRenderer,
  createLinkMarkRenderer,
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
  /** `renderToReactElement` otherwise compiles a fresh one on every render. */
  schema: Schema
  nodeMapping: RichTextNodeMapping
  markMapping: RichTextMarkMapping
}

// TODO: Revisit the cache here (leaks)
const renderConfigCache = new Map<string, RenderConfig>()

export function getRenderConfig(
  nodeClasses?: RichTextNodeClasses | null,
  singleBlock?: SingleBlockConfig | null,
) {
  const key = JSON.stringify([nodeClasses ?? null, singleBlock ?? null])

  let config = renderConfigCache.get(key)
  if (config) {
    return config
  }

  const extensions = buildExtensions({ nodeClasses, singleBlock })
  config = {
    extensions,
    schema: getSchema(extensions),
    nodeMapping: {
      paragraph: createParagraphRenderer(nodeClasses?.paragraph),
      heading: createHeadingRenderer(nodeClasses?.heading),
      inlineSpan: createInlineSpanRenderer(nodeClasses?.inlineSpan),
      asset: createAssetPlaceholderRenderer(nodeClasses?.asset),
    },
    markMapping: {
      link: createLinkMarkRenderer({ className: nodeClasses?.link }),
    },
  }
  renderConfigCache.set(key, config)
  return config
}
