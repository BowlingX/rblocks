import type { SchemaRegistry } from '@rblocks/core/cms'
import type { DocumentTypeRegistry } from '@rblocks/core/schema'
import type * as Y from 'yjs'

import { createPageDocument, NODE_TYPE_SYMBOL_REF } from '@rblocks/core/cms'
import { z } from 'zod'

import type { OpProblem } from '../edit/static-checks.js'
import type { GraphQLClient } from '../graphql/client.js'
import type { DocumentTypeDescriptor } from '../registry/document-types.js'
import type { ComponentDescriptor } from '../registry/project-schema.js'
import type { ToolServer } from './guard.js'

import { agentIdentity } from '../collab/identity.js'
import { withDocumentRoom } from '../collab/pool.js'
import { applyOp } from '../edit/apply.js'
import { editingTargetsOf } from '../edit/editing-targets.js'
import { EditOp, writtenValuesOf } from '../edit/ops.js'
import { referenceIdsOf } from '../edit/reference-ids.js'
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
  defaultVariantIdOf,
  documentIdOf,
  type ResolvedTreeRow,
  resolveTreeRow,
  type TreeKind,
  TreeKindSchema,
} from './resolve-row.js'
import { errorResult, jsonResult } from './result.js'
import { selectVariant, variantsOf } from './variants/resolve.js'

const DESCRIPTION = [
  'Apply a batch of edits to one document as one live change. Every op is',
  'validated first, so a refused batch changes nothing; richtext is checked',
  "against its field's schema.",
  'Node and slot ids come from get_document; a slot is `${nodeId}:${slotName}`.',
  'The result lists `created` node ids in op order with the `ref` each was',
  'given. Within a batch, `"ref": "<alias>"` on the add_component that',
  'creates a parent lets later ops write `parent: "@<alias>:<slotName>"`; the',
  'defining op comes first and `@` addresses only `parent`.',
  'add_component materialises `defaultProps` and `defaultSlots`; pass',
  '`"seedDefaultSlots": false`, or a list of slot names, to create slots empty.',
  '`edit_richtext` edits one field per block by 0-based index from',
  'get_document; pass `expect` so a stale index refuses instead of overwriting',
  'a parallel human edit. A `singleBlock` field is `replace` at index 0; a',
  'whole-field set_props write suits first fills.',
  '`set_node_name` labels a node in the layers panel; get_document reports',
  'them under `names`.',
].join(' ')

const InputSchema = z.object({
  rowId: z.string().describe('Tree row id, as returned by find_documents.'),
  kind: TreeKindSchema.optional(),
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
  documentTypes: DocumentTypeDescriptor[]
  documentTypeRegistry: DocumentTypeRegistry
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
  /** The document's own id: stored by symbol references, compared by the self-reference guard. */
  documentId: string
}

function targetOf(node: ResolvedTreeRow | null | undefined): EditTarget | null {
  const variantId = defaultVariantIdOf(node)
  const documentId = documentIdOf(node)
  return variantId && documentId ? { variantId, documentId } : null
}

async function resolveTarget(
  deps: EditDocumentDeps,
  rowId: string,
  kind: TreeKind,
  variant: string | undefined,
) {
  const node = await resolveTreeRow(deps.gql, rowId, kind)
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
  index: number
  node: string
  path: string
  blocks: number
  changed: number[]
}

/**
 * Stays synchronous end to end: remote Yjs updates apply on the event loop, so nothing
 * can land between reading the live fragments and the transact that writes them.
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
    // The DOCUMENT id, not the room's variant id; they diverge once a document has several variants.
    documentId: target.documentId,
    documentTypeRegistry: deps.documentTypeRegistry,
  })
  const checkCtx = {
    components: deps.components,
    schemaRegistry: deps.schemaRegistry,
    documentTypes: deps.documentTypes,
    documentTypeRegistry: deps.documentTypeRegistry,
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
    writtenValuesOf(op).flatMap((value) => scan(value)),
  )
}

async function runEdit(deps: EditDocumentDeps, input: EditInput) {
  const staticProblems = staticOpProblems(input.ops, deps.components)
  if (staticProblems.length > 0) return problemReport(staticProblems)

  const kind = input.kind ?? 'page'
  const referenced = referenceIdsOf(
    input.ops,
    deps.components,
    deps.documentTypes,
  )
  // All four must land before the room opens (an unreadable symbol reference would
  // otherwise fabricate an empty subdoc), and none reads the others, so they go out together.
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
