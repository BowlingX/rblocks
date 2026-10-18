import { mapWithConcurrency } from '@rblocks/core/schema'

import type { GraphQLClient } from '#graphql/client.js'

import { SymbolDocumentQuery, VariantStampQuery } from '#graphql/operations.js'

import type { EditOp, OpProblem } from './ops.js'

import { RESOLVE_CONCURRENCY } from './ops.js'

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
async function probe(gql: GraphQLClient, rowId: string) {
  const documentId = await documentIdFor(gql, rowId)
  if (!documentId) {
    return {
      message: `No symbol for row "${rowId}". Use find_documents with kind 'symbol' to obtain one; folder rows carry no symbol.`,
    }
  }
  const stamp = await gql(VariantStampQuery, { variantId: documentId })
  if (!stamp.documentVariant) {
    return {
      message: `Symbol "${rowId}" has no readable content to reference. Referencing it would leave an empty gap in the page that no editor can open.`,
    }
  }
  return { documentId }
}

/** Runs before the room opens, so an unreadable symbol is refused without touching the document. */
export async function resolveSymbolRefs(gql: GraphQLClient, ops: EditOp[]) {
  const resolutions: SymbolResolutions = new Map()
  const problems: OpProblem[] = []

  const targets = ops.flatMap((op, index) =>
    op.op === 'add_symbol_ref' ? [{ index, rowId: op.symbol }] : [],
  )
  const rowIds = [...new Set(targets.map((target) => target.rowId))]
  const probes = await mapWithConcurrency(
    rowIds,
    (rowId) => probe(gql, rowId),
    RESOLVE_CONCURRENCY,
  )
  const byRowId = new Map(rowIds.map((rowId, at) => [rowId, probes[at]!]))

  for (const { index, rowId } of targets) {
    const { documentId, message } = byRowId.get(rowId)!
    if (documentId) resolutions.set(index, documentId)
    else if (message) problems.push(problem(index, message))
  }

  return { resolutions, problems }
}
