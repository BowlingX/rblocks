import { isProseMirrorJson } from '@rblocks/core/cms'
import { assetNodePlacementSchema } from '@rblocks/core/fields'
import {
  ASSET_NODE_NAME,
  buildFieldPmSchema,
  hasProseMirrorContent,
  HEADING_LEVELS,
  isCodeLanguage,
  isTextAlignment,
  LINK_MARK_NAME,
  linkMarkAttrsSchema,
  TABLE_NODE_NAME,
} from '@rblocks/core/tiptap/schema'
import { Node as PmNode, type Schema } from '@tiptap/pm/model'
import * as z from 'zod'

import type { RichTextSchemaConstraint } from '#registry/richtext-constraints.js'

import { metadataProblem } from '#registry/asset-overrides.js'
import { linksEnabled } from '#registry/richtext-constraints.js'

import type { JsonNode } from './pm-json.js'

import { walkPmJson } from './pm-json.js'

const ALLOWED_HEADING_LEVELS = new Set<number>(HEADING_LEVELS)

/**
 * Rules the ProseMirror schema does not express: a level outside 1 to 6 reaches the renderer
 * as `h7`; an absent level defaults to 1 but an explicit `null` survives as a level-less heading.
 */
function headingProblem(attrs: Record<string, unknown>) {
  const level = attrs['level']
  if (level === undefined) return null
  if (typeof level === 'number' && ALLOWED_HEADING_LEVELS.has(level)) {
    return null
  }
  return `heading level ${String(level)} is out of range; use ${HEADING_LEVELS.join(', ')}`
}

function codeLanguageProblem(attrs: Record<string, unknown>) {
  const language = attrs['language']
  if (language == null || isCodeLanguage(language)) return null
  return `code block language ${JSON.stringify(language)} is not a plain identifier such as "ts" or "c++"`
}

function alignProblem(attrs: Record<string, unknown>) {
  const align = attrs['textAlign']
  if (typeof align !== 'string' || isTextAlignment(align)) return null
  return `unknown text alignment "${align}"`
}

const NO_ASSETS =
  'this field does not enable assets, so it cannot hold asset nodes or asset links; a field that takes them reports `assetKinds` in its `richText` entry'

/** The ProseMirror schema treats these as opaque, so nothing else checks them. */
function assetProblem(
  attrs: Record<string, unknown>,
  constraint: RichTextSchemaConstraint,
) {
  if (!constraint.assetKinds) return NO_ASSETS
  const parsed = assetNodePlacementSchema.safeParse(attrs)
  if (!parsed.success) {
    return `an asset node takes \`alt\` and \`caption\` for this placement and, on an image, \`priority\`, \`image\`, \`watermark\`, \`watermarkPosition\` and \`metadata\`: ${z.prettifyError(parsed.error)}`
  }
  if (constraint.imageEdit === false && attrs['image'] != null) {
    return 'this field does not allow per-placement image edits, so an `asset` node cannot carry `image`'
  }
  return metadataProblem(attrs['metadata'], constraint.overridable)
}

/** The schema of every field of several blocks has the nodes, so only this gates them. */
function tableProblem(
  _attrs: Record<string, unknown>,
  { tables, singleBlock }: RichTextSchemaConstraint,
) {
  return tables || singleBlock
    ? null
    : 'this field does not enable tables; a field that takes them reports `tables` in its `richText` entry'
}

/** The mark is in every field's schema (y-tiptap drops items with unknown marks), so only this gates it. */
function linkProblem(
  attrs: Record<string, unknown>,
  constraint: RichTextSchemaConstraint,
) {
  if (!linksEnabled(constraint.features)) {
    return 'this field does not enable links, so write its text without link marks; a field that takes them reports `linkKinds` in its `richText` entry'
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
  [TABLE_NODE_NAME]: tableProblem,
  codeBlock: codeLanguageProblem,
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
  if (!isProseMirrorJson(value)) {
    return [
      'richtext expects a ProseMirror document: {"type":"doc","content":[...]}',
    ]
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
