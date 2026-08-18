import { z } from 'zod'

import type { GraphQLClient } from '../graphql/client.js'

import {
  ResolvePageQuery,
  ResolveSymbolQuery,
  ResolveTemplateQuery,
} from '../graphql/operations.js'

export const TreeKindSchema = z
  .enum(['page', 'symbol', 'template'])
  .describe('Which tree the row belongs to. Defaults to pages.')

export type TreeKind = z.infer<typeof TreeKindSchema>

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

/** Folder rows carry no document. */
export function documentIdOf(row: ResolvedTreeRow | null | undefined) {
  return row && 'documentId' in row ? (row.documentId ?? undefined) : undefined
}

export function defaultVariantIdOf(row: ResolvedTreeRow | null | undefined) {
  return row && 'defaultVariant' in row ? row.defaultVariant?.rowId : undefined
}
