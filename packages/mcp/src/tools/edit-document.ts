import type { SchemaRegistry } from '@rblocks/core/cms'
import type * as Y from 'yjs'

import { createPageDocument, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { z } from 'zod'

import type { OpProblem } from '../edit/static-checks.js'
import type { GraphQLClient } from '../graphql/client.js'
import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { McpDocumentTypeRegistry } from '../registry/types.js'
import type { ToolServer } from './guard.js'

import { agentIdentity } from '../collab/identity.js'
import { withDocumentRoom } from '../collab/pool.js'
import { applyOp } from '../edit/apply.js'
import { editingTargetsOf } from '../edit/editing-targets.js'
import { EditOp, propBagOf, richTextEditContents } from '../edit/ops.js'
import { referenceIdsOf } from '../edit/reference-check.js'
import {
  embeddedAssetIds,
  fetchAssets,
  type ResolvedAsset,
} from '../edit/resolve-assets.js'
import {
  embeddedLinkRowIds,
  fetchLinkTargets,
  type ResolvedLink,
} from '../edit/resolve-links.js'
import {
  resolveSymbolRefs,
  type SymbolResolutions,
} from '../edit/resolve-symbols.js'
import { prepareRichTextEdits } from '../edit/richtext-edit.js'
import { runtimeOpProblems } from '../edit/runtime-checks.js'
import { staticOpProblems } from '../edit/static-checks.js'
import {
  ResolvePageQuery,
  ResolveSymbolQuery,
  ResolveTemplateQuery,
} from '../graphql/operations.js'
import { errorResult, jsonResult } from './result.js'
import { selectVariant, variantsOf } from './variants/resolve.js'

const DESCRIPTION = [
  'Apply a batch of edits to one document, as one change that other editors in',
  'the room see live. Every op is validated before any is applied — a document',
  'is never left half-edited — so a rejected batch changes nothing. Richtext is',
  "checked against the target field's own schema, and a violation is reported",
  'rather than written.',
  'Node ids and slot ids come from get_document; a slot is `${nodeId}:${slotName}`.',
  'The result reports `created` — the id of every node an add_component or',
  'add_symbol_ref op made, in op order, each carrying the `ref` it was given —',
  'so a follow-up batch can address them without re-reading the document.',
  'A node this batch creates is addressable within the same batch: put',
  '`"ref": "<alias>"` on the add_component that creates the parent and write a',
  "child's `parent` as `@<alias>:<slotName>`. The defining op must come first,",
  'an alias is defined once, and `@` addresses only `parent` — `node` and',
  '`target` still take real ids.',
  'Creating a component also materialises its `defaultProps` and any',
  '`defaultSlots` children; describe_component reports both. Pass',
  '`"seedDefaultSlots": false` to create every slot empty instead, or a list of',
  'slot names to empty only those and leave the rest seeded — otherwise',
  'children this batch adds land after the seeded example content.',
  'A richtext field that already holds content is edited per block with the',
  '`edit_richtext` op: address top-level blocks by their 0-based index from',
  'get_document, pass `expect` so a stale index refuses instead of overwriting,',
  'and only the addressed blocks change — edits a human makes elsewhere in the',
  'field at the same time survive. The result reports `richtext` per such op:',
  'the resulting block count and the final indices written. A `singleBlock`',
  'field is one block, edited with `replace` at index 0. Whole-field richtext',
  'via set_props suits first fills and deliberate full rewrites.',
  'The `set_node_name` op labels a node in the editor’s layers panel, which is',
  'worth doing for the handful of nodes a human will look for; get_document',
  'reports the ones that carry a name under `names`.',
].join(' ')

const InputSchema = z.object({
  rowId: z.string().describe('Tree row id, as returned by find_documents.'),
  kind: z
    .enum(['page', 'symbol', 'template'])
    .optional()
    .describe('Which tree the row belongs to. Defaults to pages.'),
  variant: z
    .string()
    .optional()
    .describe(
      'Variant id to edit, from the `variants` get_document reports. Omit for the variant the editor opens.',
    ),
  ops: z.array(EditOp).min(1).describe('Applied in order, as one transaction.'),
})

type EditInput = z.infer<typeof InputSchema>

const OutputSchema = z.object({
  rowId: z.string(),
  variantId: z.string(),
  applied: z.number().describe('Number of ops applied, all or nothing.'),
  created: z
    .array(
      z.object({
        index: z.number().describe('Index of the op that created it.'),
        id: z.string(),
        type: z.string(),
        ref: z.string().optional().describe('The alias the op was given.'),
      }),
    )
    .optional(),
  richtext: z
    .array(
      z.object({
        index: z.number().describe('Index of the op that wrote it.'),
        node: z.string(),
        path: z.string(),
        blocks: z.number().describe('Block count of the field after the edit.'),
        changed: z.array(z.number()).describe('Final indices written.'),
      }),
    )
    .optional(),
})

export interface EditDocumentDeps {
  gql: GraphQLClient
  components: ComponentDescriptor[]
  schemaRegistry: SchemaRegistry
  documentTypeRegistry: McpDocumentTypeRegistry
  collabUrl: string
  token: string
}

function problemReport(problems: OpProblem[]) {
  const lines = problems.map(
    (problem) => `  ops[${problem.index}] (${problem.op}): ${problem.message}`,
  )
  return errorResult(
    `Nothing was changed. ${problems.length} problem(s):\n${lines.join('\n')}`,
  )
}

interface CreatedNode {
  /** Index of the op that created it, into the `ops` array as submitted. */
  index: number
  id: string
  type: string
  /** Echoed back so a follow-up batch can match an alias to its real id. */
  ref?: string
}

function createdTypeOf(op: EditInput['ops'][number]): string {
  return op.op === 'add_component' ? op.type : NODE_TYPE_SYMBOL_REF
}

interface EditTarget {
  /** Room name. The ACTIVE variant, which equals the document id only while a document has one variant. */
  variantId: string
  /** The document's own id — what a symbol reference stores, and what the self-reference guard compares against. */
  documentId: string
}

function targetOf(node: unknown): EditTarget | null {
  if (typeof node !== 'object' || node === null) return null
  const record = node as {
    documentId?: string | null
    defaultVariant?: { rowId?: string } | null
  }
  const variantId = record.defaultVariant?.rowId
  const documentId = record.documentId
  return variantId && documentId ? { variantId, documentId } : null
}

async function resolveNode(
  deps: EditDocumentDeps,
  rowId: string,
  kind: 'page' | 'symbol' | 'template',
) {
  // A row id is only meaningful alongside the tree (kind) it came from.
  if (kind === 'symbol') {
    const data = await deps.gql(ResolveSymbolQuery, { rowId })
    return data.symbolTrees?.nodes?.[0]
  }
  if (kind === 'template') {
    const data = await deps.gql(ResolveTemplateQuery, { rowId })
    return data.templateTrees?.nodes?.[0]
  }
  const data = await deps.gql(ResolvePageQuery, { rowId })
  return data.documentTrees?.nodes?.[0]
}

async function resolveTarget(
  deps: EditDocumentDeps,
  rowId: string,
  kind: 'page' | 'symbol' | 'template',
  variant: string | undefined,
) {
  const node = await resolveNode(deps, rowId, kind)
  const target = targetOf(node)
  if (!target || !variant) return target
  return {
    ...target,
    variantId: selectVariant(variantsOf(node), variant, target.variantId),
  }
}

interface EditResolutions {
  symbols: SymbolResolutions
  assets: Map<string, ResolvedAsset>
  links: Map<string, ResolvedLink>
}

interface EditedRichText {
  /** Index of the op that wrote it, into the `ops` array as submitted. */
  index: number
  node: string
  path: string
  /** Block count of the field after the edit. */
  blocks: number
  /** Final indices of the blocks the op wrote. */
  changed: number[]
}

/**
 * Stays synchronous end to end: remote Yjs updates apply on the event loop,
 * so nothing can land between reading the live fragments for section edits
 * and the transact that writes them.
 */
function applyBatch(
  ydoc: Y.Doc,
  deps: EditDocumentDeps,
  target: EditTarget,
  ops: EditInput['ops'],
  resolutions: EditResolutions,
) {
  const doc = createPageDocument({
    ydoc,
    registry: deps.schemaRegistry,
    // The DOCUMENT id, not the room's variant id — they diverge once a
    // document has more than one variant.
    documentId: target.documentId,
  })
  const checkCtx = {
    components: deps.components,
    schemaRegistry: deps.schemaRegistry,
    documentTypes: deps.documentTypeRegistry,
    ...resolutions,
  }
  const prepared = prepareRichTextEdits(doc, ops, checkCtx)
  const problems = [
    ...runtimeOpProblems(doc, ops, checkCtx),
    ...prepared.problems,
  ]
  if (problems.length > 0) return { problems, created: [], richtext: [] }

  const created: CreatedNode[] = []
  const refs = new Map<string, string>()
  const applyCtx = {
    symbols: resolutions.symbols,
    richtext: prepared.targets,
    refs,
  }
  ydoc.transact(() => {
    ops.forEach((op, index) => {
      const id = applyOp(doc, op, index, applyCtx)
      if (!id) return
      const ref = op.op === 'add_component' ? op.ref : undefined
      created.push({ index, id, type: createdTypeOf(op), ref })
      if (ref) refs.set(ref, id)
    })
  })
  const richtext: EditedRichText[] = [...prepared.targets].map(
    ([index, written]) => {
      const op = ops[index] as Extract<EditOp, { op: 'edit_richtext' }>
      return {
        index,
        node: op.node,
        path: op.path,
        blocks: written.json.content.length,
        changed: written.changed,
      }
    },
  )
  return { problems: [], created, richtext }
}

/**
 * The marker settles in `finally`, so a refused batch never leaves one behind;
 * created ids exist only post-transact, so the extend is what marks root adds.
 */
export async function editInRoom(
  deps: EditDocumentDeps,
  target: EditTarget,
  ops: EditInput['ops'],
  resolutions: EditResolutions,
) {
  return await withDocumentRoom(
    {
      collabUrl: deps.collabUrl,
      token: deps.token,
      variantId: target.variantId,
      user: () => agentIdentity(deps.gql),
      requireWritable: true,
    },
    (ydoc, editing) => {
      const hold = editing.hold(editingTargetsOf(ops))
      try {
        const outcome = applyBatch(ydoc, deps, target, ops, resolutions)
        if (outcome.created.length > 0) {
          hold.extend(outcome.created.map((node) => ({ node: node.id })))
        }
        return outcome
      } finally {
        hold.settle()
      }
    },
  )
}

function embeddedIdsOf(
  ops: EditInput['ops'],
  scan: (value: unknown) => string[],
): string[] {
  return ops.flatMap((op) =>
    [
      ...Object.values(propBagOf(op) ?? {}),
      ...richTextEditContents(op),
    ].flatMap((value) => scan(value)),
  )
}

async function runEdit(deps: EditDocumentDeps, input: EditInput) {
  const staticProblems = staticOpProblems(input.ops, deps.components)
  if (staticProblems.length > 0) return problemReport(staticProblems)

  const kind = input.kind ?? 'page'
  const referenced = referenceIdsOf(input.ops, deps.components)
  // All four must land before the room opens — an unreadable symbol
  // reference would otherwise fabricate an empty subdoc — and none reads the
  // others, so they go out together.
  const [symbols, assets, links, target] = await Promise.all([
    resolveSymbolRefs(deps.gql, input.ops),
    fetchAssets(deps.gql, [
      ...new Set([
        ...embeddedIdsOf(input.ops, embeddedAssetIds),
        ...referenced.assets,
      ]),
    ]),
    fetchLinkTargets(deps.gql, [
      ...new Set([
        ...embeddedIdsOf(input.ops, embeddedLinkRowIds),
        ...referenced.links,
      ]),
    ]),
    resolveTarget(deps, input.rowId, kind, input.variant),
  ])
  if (symbols.problems.length > 0) return problemReport(symbols.problems)
  if (!target) {
    return errorResult(
      `No editable ${kind} for row "${input.rowId}". If this row came from a different tree, pass \`kind\`; find_documents reports which tree it searched.`,
    )
  }

  const outcome = await editInRoom(deps, target, input.ops, {
    symbols: symbols.resolutions,
    assets,
    links,
  })
  if (outcome.problems.length > 0) return problemReport(outcome.problems)

  return jsonResult({
    rowId: input.rowId,
    variantId: target.variantId,
    applied: input.ops.length,
    ...(outcome.created.length > 0 ? { created: outcome.created } : {}),
    ...(outcome.richtext.length > 0 ? { richtext: outcome.richtext } : {}),
  })
}

export function registerEditDocumentTool(
  server: ToolServer,
  deps: EditDocumentDeps,
) {
  server.registerTool(
    'edit_document',
    {
      title: 'Edit document',
      description: DESCRIPTION,
      inputSchema: InputSchema,
      outputSchema: OutputSchema,
      annotations: { readOnlyHint: false, openWorldHint: false },
    },
    (input) => runEdit(deps, input),
  )
}
