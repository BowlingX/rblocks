import { anchorSchema } from '@rblocks/core/cms/assets'
import {
  ASSET_ALT_MAX_LENGTH,
  ASSET_CAPTION_MAX_LENGTH,
  assetMetadataOverrideSchema,
} from '@rblocks/core/fields'
import { assetImageOptionsSchema } from '@rblocks/core/internal/cms/assets/image-options-schema.js'
import {
  ASSET_NODE_NAME,
  buildFieldPmSchema,
  hasProseMirrorContent,
  HEADING_LEVELS,
  LINK_MARK_NAME,
  linkMarkAttrsSchema,
} from '@rblocks/core/tiptap/schema'
import { Node as PmNode, type Schema } from '@tiptap/pm/model'
import { z } from 'zod'

import type { RichTextSchemaConstraint } from '#registry/richtext-constraints.js'

import { metadataProblem } from '#registry/asset-overrides.js'
import { linksEnabled } from '#registry/richtext-constraints.js'

import type { JsonNode } from './pm-json.js'

import { walkPmJson } from './pm-json.js'

const ALLOWED_HEADING_LEVELS = new Set<number>(HEADING_LEVELS)
const ALIGNMENTS = new Set(['left', 'center', 'right', 'justify'])

/**
 * Rules the ProseMirror schema does not express: a level outside 1 to 6 reaches the renderer
 * as `h7`; an absent level defaults to 1 but an explicit `null` survives as a level-less heading.
 */
function headingProblem(attrs: Record<string, unknown>) {
  const level = attrs['level']
  if (level === undefined) return null
  if (ALLOWED_HEADING_LEVELS.has(Number(level))) return null
  return `heading level ${String(level)} is out of range; use ${HEADING_LEVELS.join(', ')}`
}

function alignProblem(attrs: Record<string, unknown>) {
  const align = attrs['textAlign']
  if (typeof align !== 'string' || ALIGNMENTS.has(align)) return null
  return `unknown text alignment "${align}"`
}

/** Nullish, not optional: a node stores a cleared flag as `null` where the field value omits the key. */
const authoredAssetAttrs = z.object({
  alt: z.string().max(ASSET_ALT_MAX_LENGTH).nullish(),
  caption: z.string().max(ASSET_CAPTION_MAX_LENGTH).nullish(),
  priority: z.boolean().nullish(),
  image: assetImageOptionsSchema.nullish(),
  watermark: z.boolean().nullish(),
  watermarkPosition: anchorSchema.nullish(),
  metadata: assetMetadataOverrideSchema.nullish(),
})

const NO_ASSETS =
  'this field does not enable assets, so it cannot hold asset nodes or asset links'

/** The ProseMirror schema treats these as opaque, so nothing else checks them. */
function assetProblem(
  attrs: Record<string, unknown>,
  constraint: RichTextSchemaConstraint,
) {
  if (!constraint.assetKinds) return NO_ASSETS
  const parsed = authoredAssetAttrs.safeParse(attrs)
  if (!parsed.success) {
    return `an asset node takes \`alt\` and \`caption\` for this placement and, on an image, \`priority\`, \`image\`, \`watermark\`, \`watermarkPosition\` and \`metadata\`: ${z.prettifyError(parsed.error)}`
  }
  if (constraint.imageEdit === false && attrs['image'] != null) {
    return 'this field does not allow per-placement image edits, so an `asset` node cannot carry `image`'
  }
  return metadataProblem(attrs['metadata'], constraint.overridable)
}

/** The mark is in every field's schema (y-tiptap drops items with unknown marks), so only this gates it. */
function linkProblem(
  attrs: Record<string, unknown>,
  constraint: RichTextSchemaConstraint,
) {
  if (!linksEnabled(constraint.features)) {
    return 'this field does not enable links, so it cannot hold link marks'
  }
  if (attrs['kind'] === 'asset' && !constraint.assetKinds) return NO_ASSETS
  const parsed = linkMarkAttrsSchema.safeParse(attrs)
  if (!parsed.success) {
    return `a link mark takes \`kind\` plus that kind's target: ${z.prettifyError(parsed.error)}`
  }
  return null
}

const NODE_CHECKS: Record<
  string,
  (
    attrs: Record<string, unknown>,
    constraint: RichTextSchemaConstraint,
  ) => string | null
> = {
  [ASSET_NODE_NAME]: assetProblem,
  [LINK_MARK_NAME]: linkProblem,
  heading: headingProblem,
  image: () =>
    'plain `image` nodes bypass the asset library; insert an `asset` node referencing a library asset instead',
}

/** `textAlign` is an attr any block may carry, so it has no node type to key on. */
function nodeProblems(json: JsonNode, constraint: RichTextSchemaConstraint) {
  const problems = new Set<string>()
  walkPmJson(json, (node) => {
    const attrs = node.attrs ?? {}
    for (const problem of [
      NODE_CHECKS[String(node.type)]?.(attrs, constraint),
      alignProblem(attrs),
    ]) {
      if (problem) problems.add(problem)
    }
  })
  return [...problems]
}

const schemaByConstraint = new WeakMap<RichTextSchemaConstraint, Schema>()

/**
 * Building a field schema instantiates StarterKit and compiles every content expression, so it
 * is cached per constraint (a process-lifetime singleton).
 */
function fieldPmSchema(constraint: RichTextSchemaConstraint) {
  const cached = schemaByConstraint.get(constraint)
  if (cached) return cached
  const schema = buildFieldPmSchema({
    features: constraint.features === 'auto' ? undefined : constraint.features,
    singleBlock: constraint.singleBlock,
  })
  schemaByConstraint.set(constraint, schema)
  return schema
}

function structuralProblem(
  json: JsonNode,
  constraint: RichTextSchemaConstraint,
) {
  try {
    PmNode.fromJSON(fieldPmSchema(constraint), json as never).check()
    return null
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return `does not fit this field's schema (${detail})`
  }
}

/**
 * Validates against the field's own schema, not the maximal storage one: content the field
 * forbids is silently deleted by the editor on next load, so this is the only place to catch it.
 */
export function richTextProblems(
  value: unknown,
  constraint: RichTextSchemaConstraint,
) {
  if (typeof value !== 'object' || value === null) {
    return ['richtext expects a ProseMirror JSON document']
  }
  const json = value as JsonNode
  const problems = nodeProblems(json, constraint)
  // A doc with no blocks is the empty field: what the editor and the Yjs layer mean by empty.
  if (hasProseMirrorContent(json)) {
    const structural = structuralProblem(json, constraint)
    if (structural) problems.push(structural)
  }
  return problems
}
