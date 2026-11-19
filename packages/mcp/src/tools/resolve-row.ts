import type { GraphQLClient } from '#graphql/client.js'

import {
  ResolvePageQuery,
  ResolveSymbolQuery,
  ResolveTemplateQuery,
} from '#graphql/operations.js'

import type { TreeKind } from './tree-kind.js'

import { ToolError, ToolErrorCode } from './result.js'

/** A row id is only meaningful alongside the tree it came from; each has its own root field. */
export async function resolveTreeRow(
  gql: GraphQLClient,
  rowId: string,
  kind: TreeKind,
) {
  if (kind === 'symbol') {
    const data = await gql(ResolveSymbolQuery, { rowId })
    return data.symbolTrees?.nodes?.[0]
  }
  if (kind === 'template') {
    const data = await gql(ResolveTemplateQuery, { rowId })
    return data.templateTrees?.nodes?.[0]
  }
  const data = await gql(ResolvePageQuery, { rowId })
  return data.documentTrees?.nodes?.[0]
}

export type ResolvedTreeRow = NonNullable<
  Awaited<ReturnType<typeof resolveTreeRow>>
>

export function unknownRowText(tree: TreeKind, rowId: string) {
  return `No ${tree} tree row "${rowId}". If this row came from a different tree, pass \`kind\`; find_documents reports which tree it searched.`
}

export function folderRowText(rowId: string) {
  return `Row "${rowId}" is a folder and holds no document; manage_tree lists the documents below it.`
}

/** Folder rows carry no document. */
export function documentIdOf(row: ResolvedTreeRow | null | undefined) {
  return row && 'documentId' in row ? (row.documentId ?? undefined) : undefined
}

export function defaultVariantIdOf(row: ResolvedTreeRow | null | undefined) {
  return row && 'defaultVariant' in row ? row.defaultVariant?.rowId : undefined
}

export interface RowTarget {
  /** Room name. The ACTIVE variant, which equals the document id only while a document has one variant. */
  variantId: string
  /** The document's own id: stored by symbol references, compared by the self-reference guard. */
  documentId: string
}

/** Null for folder rows, which carry no document. */
function targetOf(row: ResolvedTreeRow | null | undefined): RowTarget | null {
  const variantId = defaultVariantIdOf(row)
  const documentId = documentIdOf(row)
  return variantId && documentId ? { variantId, documentId } : null
}

export interface DocumentRow extends RowTarget {
  node: ResolvedTreeRow
}

/** Separates a folder row from a missing one; the two deserve different answers. */
export async function lookupDocumentRow(
  gql: GraphQLClient,
  rowId: string,
  kind: TreeKind,
) {
  const node = await resolveTreeRow(gql, rowId, kind)
  const target = targetOf(node)
  return {
    found: node != null,
    row: node && target ? { node, ...target } : null,
  }
}

export async function resolveDocumentRow(
  gql: GraphQLClient,
  rowId: string,
  kind: TreeKind,
): Promise<DocumentRow> {
  const { found, row } = await lookupDocumentRow(gql, rowId, kind)
  if (!found) {
    throw new ToolError(unknownRowText(kind, rowId), ToolErrorCode.RowMissing)
  }
  if (!row) throw new ToolError(folderRowText(rowId), ToolErrorCode.RowIsFolder)
  return row
}
