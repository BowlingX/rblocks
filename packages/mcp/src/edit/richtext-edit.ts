import type { PageDocument, SchemaRegistry } from '@rblocks/core/cms'

import { matchesWildcardPath } from '@rblocks/core/cms'
import { isRichText } from '@rblocks/core/yjs'

import type { RichTextConstraint } from '../registry/richtext-constraints.js'
import type { EditOp, RichTextEditStep } from './ops.js'
import type { JsonNode } from './pm-json.js'
import type { RuntimeCheckContext } from './runtime-checks.js'
import type { OpProblem } from './static-checks.js'

import { editContentBlocks } from './ops.js'
import { walkPmJson } from './pm-json.js'
import { applyAssetResolutions } from './resolve-assets.js'
import { applyLinkResolutions } from './resolve-links.js'
import { richTextProblems } from './richtext-check.js'
import { resolvePropsTarget } from './runtime-checks.js'

type EditRichTextOp = Extract<EditOp, { op: 'edit_richtext' }>

export interface RichTextEditTarget {
  json: { type: 'doc'; content: unknown[] }
  /** Final indices of the blocks the op wrote. */
  changed: number[]
}

export interface PreparedRichTextEdits {
  problems: OpProblem[]
  targets: Map<number, RichTextEditTarget>
}

function fieldConstraint(
  constraints: readonly RichTextConstraint[],
  path: string,
): RichTextConstraint | null {
  const written = path.split('.')
  return (
    constraints.find((constraint) =>
      matchesWildcardPath(written, constraint.path.split('.')),
    ) ?? null
  )
}

function normalize(text: string): string {
  return text.replaceAll(/\s+/gu, ' ').trim()
}

function blockText(block: unknown): string {
  let text = ''
  walkPmJson(block as JsonNode, (node) => {
    const value = (node as { text?: unknown }).text
    if (node.type === 'text' && typeof value === 'string') text += value
  })
  return text
}

function truncate(text: string): string {
  return text.length > 120 ? `${text.slice(0, 120)}…` : text
}

function expectProblem(edit: RichTextEditStep, block: unknown): string | null {
  if (edit.expect === undefined) return null
  const wanted = normalize(edit.expect)
  const actual = normalize(blockText(block))
  if (wanted !== '' && (actual === wanted || actual.startsWith(wanted))) {
    return null
  }
  return `expect does not match block ${edit.index} — its current text is "${truncate(actual)}". The field changed since it was read; re-read it with get_document and re-derive the edit`
}

function currentBlocks(
  doc: PageDocument<SchemaRegistry>,
  op: EditRichTextOp,
): unknown[] | string {
  const value = doc.getNodeField(op.node, op.path)
  if (value === undefined || value === null) return []
  if (!isRichText(value)) {
    return 'does not hold richtext right now — rewrite the field whole with set_props first'
  }
  const content = value.toJSONContent()['content']
  return Array.isArray(content) ? content : []
}

interface EditPlan {
  problems: string[]
  /** Replacement blocks per original index; a delete is a replacement with none. */
  replaceAt: Map<number, unknown[]>
  before: Map<number, unknown[]>
  after: Map<number, unknown[]>
  appends: unknown[]
}

function indexedEditProblem(
  edit: RichTextEditStep,
  index: number,
  blocks: unknown[],
): string | null {
  if (index < blocks.length) return expectProblem(edit, blocks[index])
  if (blocks.length === 0)
    return 'the field is empty — only append can add to it'
  return `index ${index} is out of range — the field holds ${blocks.length} block(s), valid indices are 0–${blocks.length - 1}`
}

function recordEdit(plan: EditPlan, edit: RichTextEditStep, index: number) {
  if (edit.action === 'replace' || edit.action === 'delete') {
    plan.replaceAt.set(index, editContentBlocks(edit))
  } else {
    const slot = edit.action === 'insert_before' ? plan.before : plan.after
    slot.set(index, [...(slot.get(index) ?? []), ...editContentBlocks(edit)])
  }
}

function planEdits(op: EditRichTextOp, blocks: unknown[]): EditPlan {
  const plan: EditPlan = {
    problems: [],
    replaceAt: new Map(),
    before: new Map(),
    after: new Map(),
    appends: [],
  }
  op.edits.forEach((edit, position) => {
    if (edit.action === 'append') {
      plan.appends.push(...editContentBlocks(edit))
      return
    }
    if (edit.index === undefined) return
    const problem = indexedEditProblem(edit, edit.index, blocks)
    if (problem) {
      plan.problems.push(`edits[${position}]: ${problem}`)
      return
    }
    recordEdit(plan, edit, edit.index)
  })
  return plan
}

interface PreparedOp {
  problems: string[]
  target: RichTextEditTarget | null
}

function assemble(op: EditRichTextOp, blocks: unknown[]): PreparedOp {
  const plan = planEdits(op, blocks)
  if (plan.problems.length > 0) return { problems: plan.problems, target: null }

  const out: unknown[] = []
  const changed: number[] = []
  const push = (block: unknown) => {
    changed.push(out.length)
    out.push(block)
  }

  blocks.forEach((block, index) => {
    for (const added of plan.before.get(index) ?? []) push(added)
    const replacement = plan.replaceAt.get(index)
    if (replacement) {
      for (const added of replacement) push(added)
    } else {
      out.push(block)
    }
    for (const added of plan.after.get(index) ?? []) push(added)
  })
  for (const added of plan.appends) push(added)

  if (out.length === 0) {
    return {
      problems: [
        'these edits would leave the field empty — a richtext field holds at least one block, so replace the last block instead of deleting it',
      ],
      target: null,
    }
  }
  return {
    problems: [],
    target: { json: { type: 'doc', content: out }, changed },
  }
}

function constraintFor(
  op: EditRichTextOp,
  constraints: readonly RichTextConstraint[],
  type: string,
): RichTextConstraint | string {
  const constraint = fieldConstraint(constraints, op.path)
  if (!constraint) {
    const known = constraints.map((entry) => entry.path).join(', ')
    return known
      ? `not a richtext prop of "${type}". Richtext paths: ${known} — a \`*\` takes a concrete index.`
      : `not a richtext prop of "${type}", which declares none.`
  }
  return constraint
}

/** A singleBlock field holds exactly one block, so only replacing it applies. */
function singleBlockProblem(
  op: EditRichTextOp,
  constraint: RichTextConstraint,
  blocks: unknown[],
): string | null {
  const singleBlock = constraint.singleBlock
  if (!singleBlock) return null
  if (blocks.length === 0) {
    return `holds exactly one ${singleBlock.tag} block and is empty — fill it whole with set_props, copying the field's \`example\` from describe_component`
  }
  const invalid = op.edits.find((step) => step.action !== 'replace')
  if (!invalid) return null
  return `holds exactly one ${singleBlock.tag} block, so \`${invalid.action}\` does not apply — \`replace\` block 0, or rewrite the field whole with set_props`
}

function prepareOne(
  doc: PageDocument<SchemaRegistry>,
  op: EditRichTextOp,
  constraints: readonly RichTextConstraint[],
  type: string,
  ctx: RuntimeCheckContext,
): PreparedOp {
  const constraint = constraintFor(op, constraints, type)
  if (typeof constraint === 'string') {
    return { problems: [constraint], target: null }
  }

  const blocks = currentBlocks(doc, op)
  if (typeof blocks === 'string') return { problems: [blocks], target: null }

  const guard = singleBlockProblem(op, constraint, blocks)
  if (guard) return { problems: [guard], target: null }

  const assembled = assemble(op, blocks)
  if (!assembled.target) return assembled

  const { json, changed } = assembled.target
  const links = changed.flatMap((index) =>
    applyLinkResolutions(json.content[index], ctx.links),
  )
  if (links.length > 0) return { problems: links, target: null }
  const assets = changed.flatMap((index) =>
    applyAssetResolutions(json.content[index], constraint, ctx.assets),
  )
  const found = [...richTextProblems(json, constraint), ...assets]
  if (found.length > 0) return { problems: found, target: null }
  return assembled
}

/**
 * Builds each edit_richtext op's whole-field target from the LIVE fragment, so
 * every block the op does not address round-trips byte-identical and the
 * diff-in-place write emits no Yjs ops for it — a human's parallel edit there
 * survives regardless of how stale the caller's last read was. Runs after the
 * room synced and before the transact; both are synchronous, so no remote
 * update can land in between.
 */
export function prepareRichTextEdits(
  doc: PageDocument<SchemaRegistry>,
  ops: EditOp[],
  ctx: RuntimeCheckContext,
): PreparedRichTextEdits {
  const problems: OpProblem[] = []
  const targets = new Map<number, RichTextEditTarget>()

  ops.forEach((op, index) => {
    if (op.op !== 'edit_richtext') return
    const resolved = resolvePropsTarget(doc, op.node, ctx)
    if (typeof resolved === 'string') {
      problems.push({ index, op: op.op, message: resolved })
      return
    }
    const prepared = prepareOne(
      doc,
      op,
      resolved.descriptor?.richText ?? [],
      resolved.type,
      ctx,
    )
    for (const message of prepared.problems) {
      problems.push({ index, op: op.op, message: `"${op.path}": ${message}` })
    }
    if (prepared.target) targets.set(index, prepared.target)
  })

  return { problems, targets }
}
