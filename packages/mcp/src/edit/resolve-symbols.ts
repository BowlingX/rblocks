import type { GraphQLClient } from '../graphql/client.js'
import type { EditOp } from './ops.js'
import type { OpProblem } from './static-checks.js'

import {
  SymbolDocumentQuery,
  VariantStampQuery,
} from '../graphql/operations.js'

/** Op index → the symbol's document id, which is what a reference stores. */
export type SymbolResolutions = Map<number, string>

function problem(index: number, message: string) {
  return { index, op: 'add_symbol_ref', message }
}

async function documentIdFor(gql: GraphQLClient, rowId: string) {
  const data = await gql(SymbolDocumentQuery, { rowId })
  const node = data.symbolTrees?.nodes?.[0]
  if (!node || !('documentId' in node)) return null
  return node.documentId ?? null
}

/**
 * `addSymbolRef` fabricates an empty subdoc for an id it does not know, persisting a bogus id
 * that no editor can open, so the probe targets the exact `document_variant` the subdoc will read.
 */
async function resolveOne(gql: GraphQLClient, index: number, rowId: string) {
  const documentId = await documentIdFor(gql, rowId)
  if (!documentId) {
    return {
      problem: problem(
        index,
        `No symbol for row "${rowId}". Use find_documents with kind 'symbol' to obtain one; folder rows carry no symbol.`,
      ),
    }
  }
  const stamp = await gql(VariantStampQuery, { variantId: documentId })
  if (!stamp.documentVariant) {
    return {
      problem: problem(
        index,
        `Symbol "${rowId}" has no readable content to reference. Referencing it would leave an empty gap in the page that no editor can open.`,
      ),
    }
  }
  return { documentId }
}

/** Runs before the room opens, so an unreadable symbol is refused without touching the document. */
export async function resolveSymbolRefs(gql: GraphQLClient, ops: EditOp[]) {
  const resolutions: SymbolResolutions = new Map()
  const problems: OpProblem[] = []

  const targets = ops
    .map((op, index) => ({ op, index }))
    .filter((entry) => entry.op.op === 'add_symbol_ref')

  const settled = await Promise.all(
    targets.map((entry) =>
      resolveOne(
        gql,
        entry.index,
        (entry.op as Extract<EditOp, { op: 'add_symbol_ref' }>).symbol,
      ),
    ),
  )

  for (const [position, outcome] of settled.entries()) {
    const index = targets[position]!.index
    if (outcome.problem) problems.push(outcome.problem)
    else if (outcome.documentId) resolutions.set(index, outcome.documentId)
  }

  return { resolutions, problems }
}
