import { assetImageOptionsSchema } from '@rblocks/core/cms/assets'
import { ASSET_ALT_MAX_LENGTH } from '@rblocks/core/fields'
import {
  ASSET_NODE_NAME,
  buildFieldPmSchema,
  HEADING_LEVELS,
  LINK_MARK_NAME,
} from '@rblocks/core/tiptap/schema'
import { Node as PmNode, type Schema } from '@tiptap/pm/model'
import { z } from 'zod'

import type { RichTextSchemaConstraint } from '../registry/richtext-constraints.js'
import type { JsonNode } from './pm-json.js'

import { walkPmJson } from './pm-json.js'

const ALLOWED_HEADING_LEVELS = new Set<number>(HEADING_LEVELS)
const ALIGNMENTS = new Set(['left', 'center', 'right', 'justify'])

/**
 * Attribute-level rules the ProseMirror schema does not express: a heading
 * level outside 1–6 reaches the renderer as `h7`, and one containing a space
 * throws out of the static renderer, taking the published page with it. An
 * absent level is fine (schema defaults it to 1); an explicit `null` is not —
 * it survives as a level-less heading.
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

/**
 * The same constraints the asset field declares. Nullish, not optional: a node
 * stores a cleared flag as `null` where the field value omits the key.
 */
const authoredAssetAttrs = z.object({
  alt: z.string().max(ASSET_ALT_MAX_LENGTH).nullish(),
  priority: z.boolean().nullish(),
  image: assetImageOptionsSchema.nullish(),
})

/** The ProseMirror schema treats these as opaque, so nothing else checks them. */
function assetProblem(attrs: Record<string, unknown>) {
  const parsed = authoredAssetAttrs.safeParse(attrs)
  if (parsed.success) return null
  return `an asset node takes \`alt\` for this placement and, on an image, \`priority\` and \`image\`: ${z.prettifyError(parsed.error)}`
}

const ATTRIBUTE_CHECKS: Record<
  string,
  (attrs: Record<string, unknown>) => string | null
> = {
  [ASSET_NODE_NAME]: assetProblem,
  heading: headingProblem,
  textAlign: alignProblem,
  image: () =>
    'plain `image` nodes bypass the asset library; insert an `asset` node referencing a library asset instead',
}

function attributeProblems(json: JsonNode) {
  const problems: string[] = []
  walkPmJson(json, (node) => {
    const check = ATTRIBUTE_CHECKS[String(node.type)]
    const problem = check?.(node.attrs ?? {})
    if (problem) problems.push(problem)
  })
  return problems
}

const schemaByConstraint = new WeakMap<RichTextSchemaConstraint, Schema>()

/**
 * Building a field schema instantiates StarterKit and compiles every content
 * expression. Cached by constraint (a process-lifetime singleton), so a patch
 * writing twenty array items reuses one schema.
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
 * Validates richtext against the schema of the field it's written to, not the
 * maximal one the storage layer parses with. Content the field forbids is not
 * rejected on write — the editor silently deletes it on next load and publish
 * serialization drops it too, so this is the only place it can be caught.
 */
export function richTextProblems(
  value: unknown,
  constraint: RichTextSchemaConstraint,
) {
  if (typeof value !== 'object' || value === null) {
    return ['richtext expects a ProseMirror JSON document']
  }
  const json = value as JsonNode
  const problems = attributeProblems(json)
  const structural = structuralProblem(json, constraint)
  if (structural) problems.push(structural)

  if (!constraint.assetKinds) {
    walkPmJson(json, (node) => {
      const usesAsset =
        node.type === ASSET_NODE_NAME ||
        (node.type === LINK_MARK_NAME && node.attrs?.['kind'] === 'asset')
      if (usesAsset) {
        problems.push(
          'this field does not enable assets, so it cannot hold asset nodes or asset links',
        )
      }
    })
  }
  return problems
}
