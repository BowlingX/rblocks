import type { GraphQLClient } from '../graphql/client.js'
import type { EditOp } from './ops.js'
import type { OpProblem } from './static-checks.js'

import {
  SymbolDocumentQuery,
  VariantStampQuery,
} from '../graphql/operations.js'

/** Op index → the symbol's document id, which is what a reference stores. */
export type SymbolResolutions = Map<number, string>

export interface SymbolResolveResult {
  resolutions: SymbolResolutions
  problems: OpProblem[]
}

function problem(index: number, message: string): OpProblem {
  return { index, op: 'add_symbol_ref', message }
}

async function documentIdFor(
  gql: GraphQLClient,
  rowId: string,
): Promise<string | null> {
  const data = await gql(SymbolDocumentQuery, { rowId })
  const node = data.symbolTrees?.nodes?.[0]
  if (!node || !('documentId' in node)) return null
  return node.documentId ?? null
}

/**
 * `addSymbolRef` fabricates an empty subdoc for an id it does not know
 * (`create-page-document.ts:494`) — every editor then opens a provider for a
 * room the server refuses, an invisible empty hole with the bogus id
 * persisted into `current_symbol_refs` and frozen at publish.
 *
 * The probe targets the exact row that subdoc will read: a `document_variant`
 * keyed by the symbol's document id, under this user's own role. Resolving
 * the tree row only proves the tree row exists.
 */
async function resolveOne(
  gql: GraphQLClient,
  index: number,
  rowId: string,
): Promise<{ documentId?: string; problem?: OpProblem }> {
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

/**
 * Runs before the room opens, so a reference to a symbol that cannot be read is
 * refused without touching the document.
 */
export async function resolveSymbolRefs(
  gql: GraphQLClient,
  ops: EditOp[],
): Promise<SymbolResolveResult> {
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
