import type {
  ResultOf,
  TypedDocumentNode,
  VariablesOf,
} from '@graphql-typed-document-node/core'

import { iteratePages } from '@rblocks/core/internal/content/page.js'
import * as z from 'zod'

import type { TreeKind } from '#gql/graphql.js'
import type { GraphQLClient } from '#graphql/client.js'

import { pageOf } from '#tools/paging.js'
import { STAMP_SHAPE, stampOf } from '#tools/stamps.js'

import {
  AddAssetFolderMutation,
  AddDocumentFolderMutation,
  AddSymbolFolderMutation,
  AddTemplateFolderMutation,
  AssetSubtreeQuery,
  DeleteAssetNodeMutation,
  DeleteDocumentNodeMutation,
  DeleteSymbolNodeMutation,
  DeleteTemplateNodeMutation,
  DocumentSubtreeQuery,
  DuplicateDocumentNodeMutation,
  DuplicateSymbolNodeMutation,
  DuplicateTemplateNodeMutation,
  EmptyAssetTrashMutation,
  EmptyDocumentTrashMutation,
  EmptySymbolTrashMutation,
  EmptyTemplateTrashMutation,
  MoveAssetNodeMutation,
  MoveDocumentNodeMutation,
  MoveSymbolNodeMutation,
  MoveTemplateNodeMutation,
  PurgeDeletedAssetNodeMutation,
  PurgeDeletedDocumentNodeMutation,
  PurgeDeletedSymbolNodeMutation,
  PurgeDeletedTemplateNodeMutation,
  RenameAssetNodeMutation,
  RenameDocumentNodeMutation,
  RenameSymbolNodeMutation,
  RenameTemplateNodeMutation,
  ReslugAssetNodeMutation,
  ReslugDocumentNodeMutation,
  ReslugSymbolNodeMutation,
  ReslugTemplateNodeMutation,
  SymbolSubtreeQuery,
  TemplateSubtreeQuery,
  UpdateDocumentNodeMutation,
  UpdateSymbolNodeMutation,
  UpdateTemplateNodeMutation,
} from './operations.js'

export const TREE_KINDS = ['page', 'symbol', 'template', 'asset'] as const

export type TreeName = (typeof TREE_KINDS)[number]

export const TreeSchema = z.enum(TREE_KINDS)

/** What a destructive action reports until it is confirmed. */
export const DRY_RUN_SHAPE = {
  wouldDelete: z.number().describe('Set when nothing was deleted yet.'),
  slugPaths: z.array(z.string()),
  hint: z.string(),
}

export function dryRunOf(
  affected: readonly { slugPath: string | null }[],
  hint: string,
) {
  return {
    confirmed: false,
    wouldDelete: affected.length,
    slugPaths: affected.flatMap((row) =>
      row.slugPath == null ? [] : [row.slugPath],
    ),
    hint,
  }
}

export const TreeRowSchema = z.object({
  nodeId: z.string(),
  name: z.string(),
  slug: z.string().nullable(),
  slugPath: z.string().nullable(),
  parentId: z.string().nullable(),
  orderIndex: z.string(),
  icon: z.string().nullable(),
  isFolder: z.boolean(),
  ...STAMP_SHAPE,
})

export type TreeRow = z.infer<typeof TreeRowSchema>

export type NodesOf<T> = T extends { nodes: readonly (infer N)[] }
  ? NonNullable<N>
  : never

type ResultRowOf<T> = T extends { result?: infer R } ? NonNullable<R> : never

/** The four trees select the same columns under their own type names; one union covers them. */
type RawRow = NodesOf<
  ResultOf<
    | typeof DocumentSubtreeQuery
    | typeof SymbolSubtreeQuery
    | typeof TemplateSubtreeQuery
    | typeof AssetSubtreeQuery
  >['subtree']
>

type AddedFolder = ResultRowOf<
  ResultOf<
    | typeof AddDocumentFolderMutation
    | typeof AddSymbolFolderMutation
    | typeof AddTemplateFolderMutation
    | typeof AddAssetFolderMutation
  >['created']
>

type Duplicated = ResultRowOf<
  ResultOf<
    | typeof DuplicateDocumentNodeMutation
    | typeof DuplicateSymbolNodeMutation
    | typeof DuplicateTemplateNodeMutation
  >['duplicated']
>

type Doc<TData, TVars> = TypedDocumentNode<TData, TVars>

interface Purged {
  purged?: { result?: number | null } | null
}

/** The page tree's variables stand in for all four: each tree's document declares the same ones, and a drift fails to typecheck in `TREES`. */
interface TreeDocuments {
  subtree: Doc<
    {
      subtree?: {
        nodes: readonly (RawRow | null)[]
        pageInfo: { hasNextPage: boolean; endCursor?: string | null }
      } | null
    },
    { rootId: string | null; after?: string | null }
  >
  move: Doc<unknown, VariablesOf<typeof MoveDocumentNodeMutation>>
  rename: Doc<
    { renamed?: { result?: { rowId: string } | null } | null },
    VariablesOf<typeof RenameDocumentNodeMutation>
  >
  reslug: Doc<unknown, VariablesOf<typeof ReslugDocumentNodeMutation>>
  remove: Doc<unknown, VariablesOf<typeof DeleteDocumentNodeMutation>>
  addFolder: Doc<
    { created?: { result?: AddedFolder | null } | null },
    VariablesOf<typeof AddDocumentFolderMutation>
  >
  purge: Doc<Purged, VariablesOf<typeof PurgeDeletedDocumentNodeMutation>>
  emptyTrash: Doc<Purged, VariablesOf<typeof EmptyDocumentTrashMutation>>
  update?: Doc<unknown, VariablesOf<typeof UpdateDocumentNodeMutation>>
  duplicate?: Doc<
    { duplicated?: { result?: Duplicated | null } | null },
    VariablesOf<typeof DuplicateDocumentNodeMutation>
  >
}

interface TreeDescriptor {
  /** The tree's name in the trash listing. */
  kind: TreeKind
  scope: 'content' | 'asset'
  /** Page folders are URL-transparent and take none; the other trees derive one from the name unless given. */
  folderSlug: 'optional' | 'forbidden'
  subtree: (
    gql: GraphQLClient,
    rootId: string | null,
  ) => Promise<readonly (RawRow | null)[]>
  move: (
    gql: GraphQLClient,
    args: VariablesOf<typeof MoveDocumentNodeMutation>,
  ) => Promise<unknown>
  /** The renamed row's id; null when no node matched. */
  rename: (
    gql: GraphQLClient,
    args: VariablesOf<typeof RenameDocumentNodeMutation>,
  ) => Promise<string | null>
  reslug: (
    gql: GraphQLClient,
    args: VariablesOf<typeof ReslugDocumentNodeMutation>,
  ) => Promise<unknown>
  remove: (
    gql: GraphQLClient,
    args: VariablesOf<typeof DeleteDocumentNodeMutation>,
  ) => Promise<unknown>
  addFolder: (
    gql: GraphQLClient,
    args: VariablesOf<typeof AddDocumentFolderMutation>,
  ) => Promise<AddedFolder | null>
  /** Absent on the asset tree, whose nodes carry no icon. */
  update?: (
    gql: GraphQLClient,
    args: VariablesOf<typeof UpdateDocumentNodeMutation>,
  ) => Promise<unknown>
  /** Absent on the asset tree; assets are uploaded, never copied. */
  duplicate?: (
    gql: GraphQLClient,
    args: VariablesOf<typeof DuplicateDocumentNodeMutation>,
  ) => Promise<Duplicated | null>
  /** Deletes one trash entry for good, or the whole trash for a null node, and answers the number of documents or assets deleted. */
  purge: (gql: GraphQLClient, nodeId: string | null) => Promise<number>
}

function defineTree(
  kind: TreeKind,
  folderSlug: TreeDescriptor['folderSlug'],
  docs: TreeDocuments,
): TreeDescriptor {
  const { update, duplicate } = docs
  return {
    kind,
    scope: kind === 'asset' ? 'asset' : 'content',
    folderSlug,
    subtree: (gql, rootId) =>
      Array.fromAsync(
        iteratePages(async (after) =>
          pageOf(
            (await gql(docs.subtree, { rootId, after })).subtree,
            (row) => row,
          ),
        ),
      ),
    move: (gql, args) => gql(docs.move, args),
    rename: async (gql, args) =>
      (await gql(docs.rename, args)).renamed?.result?.rowId ?? null,
    reslug: (gql, args) => gql(docs.reslug, args),
    remove: (gql, args) => gql(docs.remove, args),
    addFolder: async (gql, args) =>
      (await gql(docs.addFolder, args)).created?.result ?? null,
    purge: async (gql, nodeId) => {
      const { purged } =
        nodeId === null
          ? await gql(docs.emptyTrash, {})
          : await gql(docs.purge, { nodeId })
      return purged?.result ?? 0
    },
    update: update && ((gql, args) => gql(update, args)),
    duplicate:
      duplicate &&
      (async (gql, args) =>
        (await gql(duplicate, args)).duplicated?.result ?? null),
  }
}

export const TREES: Record<TreeName, TreeDescriptor> = {
  page: defineTree('document', 'forbidden', {
    subtree: DocumentSubtreeQuery,
    move: MoveDocumentNodeMutation,
    rename: RenameDocumentNodeMutation,
    reslug: ReslugDocumentNodeMutation,
    remove: DeleteDocumentNodeMutation,
    addFolder: AddDocumentFolderMutation,
    purge: PurgeDeletedDocumentNodeMutation,
    emptyTrash: EmptyDocumentTrashMutation,
    update: UpdateDocumentNodeMutation,
    duplicate: DuplicateDocumentNodeMutation,
  }),
  symbol: defineTree('symbol', 'optional', {
    subtree: SymbolSubtreeQuery,
    move: MoveSymbolNodeMutation,
    rename: RenameSymbolNodeMutation,
    reslug: ReslugSymbolNodeMutation,
    remove: DeleteSymbolNodeMutation,
    addFolder: AddSymbolFolderMutation,
    purge: PurgeDeletedSymbolNodeMutation,
    emptyTrash: EmptySymbolTrashMutation,
    update: UpdateSymbolNodeMutation,
    duplicate: DuplicateSymbolNodeMutation,
  }),
  template: defineTree('template', 'optional', {
    subtree: TemplateSubtreeQuery,
    move: MoveTemplateNodeMutation,
    rename: RenameTemplateNodeMutation,
    reslug: ReslugTemplateNodeMutation,
    remove: DeleteTemplateNodeMutation,
    addFolder: AddTemplateFolderMutation,
    purge: PurgeDeletedTemplateNodeMutation,
    emptyTrash: EmptyTemplateTrashMutation,
    update: UpdateTemplateNodeMutation,
    duplicate: DuplicateTemplateNodeMutation,
  }),
  asset: defineTree('asset', 'optional', {
    subtree: AssetSubtreeQuery,
    move: MoveAssetNodeMutation,
    rename: RenameAssetNodeMutation,
    reslug: ReslugAssetNodeMutation,
    remove: DeleteAssetNodeMutation,
    addFolder: AddAssetFolderMutation,
    purge: PurgeDeletedAssetNodeMutation,
    emptyTrash: EmptyAssetTrashMutation,
  }),
}

/** The row with the node id `reference`, or else every row at that slug path. */
export function rowsMatching<
  Row extends { nodeId: string; slugPath: string | null },
>(rows: readonly Row[], reference: string) {
  const byId = rows.find((row) => row.nodeId === reference)
  if (byId) return [byId]
  const slugPath = reference.replaceAll(/^\/+|\/+$/gu, '')
  return rows.filter((row) => row.slugPath === slugPath)
}

/** Everything below `rootId`, in no particular order. */
export function descendantsOf<
  Row extends { nodeId: string; parentId: string | null },
>(rows: readonly Row[], rootId: string) {
  const children = Map.groupBy(rows, (row) => row.parentId)
  const collected = new Set<Row>()
  const frontier = [rootId]
  while (frontier.length > 0) {
    for (const row of children.get(frontier.pop()!) ?? []) {
      if (row.nodeId === rootId || collected.has(row)) continue
      collected.add(row)
      frontier.push(row.nodeId)
    }
  }
  return [...collected]
}

const FOLDER_TYPENAMES = new Set([
  'DocumentFolder',
  'SymbolFolder',
  'TemplateFolder',
  'AssetFolder',
])

export function projectRows(nodes: readonly (RawRow | null)[]) {
  return nodes.flatMap((node) =>
    node
      ? [
          {
            nodeId: node.rowId,
            name: node.name,
            slug: node.slug ?? null,
            slugPath: node.slugPath ?? null,
            parentId: node.parentId ?? null,
            orderIndex: node.orderIndex,
            icon: 'icon' in node ? (node.icon ?? null) : null,
            isFolder: FOLDER_TYPENAMES.has(node.__typename),
            ...stampOf(node),
          },
        ]
      : [],
  )
}
