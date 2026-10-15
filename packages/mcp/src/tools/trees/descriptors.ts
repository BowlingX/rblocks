import type {
  ResultOf,
  TypedDocumentNode,
  VariablesOf,
} from '@graphql-typed-document-node/core'

import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'

import {
  SymbolChildOrdersQuery,
  TemplateChildOrdersQuery,
  TreeChildOrdersQuery,
} from '#graphql/operations.js'
import { mapNodes, pageOf } from '#tools/paging.js'
import { STAMP_SHAPE, stampOf } from '#tools/stamps.js'

import {
  AddAssetFolderMutation,
  AddDocumentFolderMutation,
  AddSymbolFolderMutation,
  AddTemplateFolderMutation,
  AssetChildOrdersQuery,
  AssetSubtreeQuery,
  DeleteAssetNodeMutation,
  DeleteDocumentNodeMutation,
  DeleteSymbolNodeMutation,
  DeleteTemplateNodeMutation,
  DocumentSubtreeQuery,
  DuplicateDocumentNodeMutation,
  DuplicateSymbolNodeMutation,
  DuplicateTemplateNodeMutation,
  MoveAssetNodeMutation,
  MoveDocumentNodeMutation,
  MoveSymbolNodeMutation,
  MoveTemplateNodeMutation,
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

type NodesOf<T> = T extends { nodes: readonly (infer N)[] }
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
  children: Doc<
    { children?: { nodes: readonly ({ orderIndex: string } | null)[] } | null },
    { parentId: string | null }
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
  update?: Doc<unknown, VariablesOf<typeof UpdateDocumentNodeMutation>>
  duplicate?: Doc<
    { duplicated?: { result?: Duplicated | null } | null },
    VariablesOf<typeof DuplicateDocumentNodeMutation>
  >
}

interface TreeDescriptor {
  scope: 'content' | 'asset'
  /** Page folders are URL-transparent and take none; the other trees derive one from the name unless given. */
  folderSlug: 'optional' | 'forbidden'
  subtree: (
    gql: GraphQLClient,
    rootId: string | null,
  ) => Promise<readonly (RawRow | null)[]>
  childOrders: (
    gql: GraphQLClient,
    parentId: string | null,
  ) => Promise<readonly string[]>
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
}

const orderIndexOf = (node: { orderIndex: string }) => node.orderIndex

async function subtreeRows(
  gql: GraphQLClient,
  query: TreeDocuments['subtree'],
  rootId: string | null,
  after: string | null = null,
): Promise<RawRow[]> {
  const page = pageOf(
    (await gql(query, { rootId, after })).subtree,
    (row) => row,
  )
  if (!page.nextCursor) return page.items
  return [
    ...page.items,
    ...(await subtreeRows(gql, query, rootId, page.nextCursor)),
  ]
}

function defineTree(
  scope: TreeDescriptor['scope'],
  folderSlug: TreeDescriptor['folderSlug'],
  docs: TreeDocuments,
): TreeDescriptor {
  const { update, duplicate } = docs
  return {
    scope,
    folderSlug,
    subtree: (gql, rootId) => subtreeRows(gql, docs.subtree, rootId),
    childOrders: async (gql, parentId) =>
      mapNodes(
        (await gql(docs.children, { parentId })).children?.nodes,
        orderIndexOf,
      ),
    move: (gql, args) => gql(docs.move, args),
    rename: async (gql, args) =>
      (await gql(docs.rename, args)).renamed?.result?.rowId ?? null,
    reslug: (gql, args) => gql(docs.reslug, args),
    remove: (gql, args) => gql(docs.remove, args),
    addFolder: async (gql, args) =>
      (await gql(docs.addFolder, args)).created?.result ?? null,
    update: update && ((gql, args) => gql(update, args)),
    duplicate:
      duplicate &&
      (async (gql, args) =>
        (await gql(duplicate, args)).duplicated?.result ?? null),
  }
}

export const TREES: Record<TreeName, TreeDescriptor> = {
  page: defineTree('content', 'forbidden', {
    subtree: DocumentSubtreeQuery,
    children: TreeChildOrdersQuery,
    move: MoveDocumentNodeMutation,
    rename: RenameDocumentNodeMutation,
    reslug: ReslugDocumentNodeMutation,
    remove: DeleteDocumentNodeMutation,
    addFolder: AddDocumentFolderMutation,
    update: UpdateDocumentNodeMutation,
    duplicate: DuplicateDocumentNodeMutation,
  }),
  symbol: defineTree('content', 'optional', {
    subtree: SymbolSubtreeQuery,
    children: SymbolChildOrdersQuery,
    move: MoveSymbolNodeMutation,
    rename: RenameSymbolNodeMutation,
    reslug: ReslugSymbolNodeMutation,
    remove: DeleteSymbolNodeMutation,
    addFolder: AddSymbolFolderMutation,
    update: UpdateSymbolNodeMutation,
    duplicate: DuplicateSymbolNodeMutation,
  }),
  template: defineTree('content', 'optional', {
    subtree: TemplateSubtreeQuery,
    children: TemplateChildOrdersQuery,
    move: MoveTemplateNodeMutation,
    rename: RenameTemplateNodeMutation,
    reslug: ReslugTemplateNodeMutation,
    remove: DeleteTemplateNodeMutation,
    addFolder: AddTemplateFolderMutation,
    update: UpdateTemplateNodeMutation,
    duplicate: DuplicateTemplateNodeMutation,
  }),
  asset: defineTree('asset', 'optional', {
    subtree: AssetSubtreeQuery,
    children: AssetChildOrdersQuery,
    move: MoveAssetNodeMutation,
    rename: RenameAssetNodeMutation,
    reslug: ReslugAssetNodeMutation,
    remove: DeleteAssetNodeMutation,
    addFolder: AddAssetFolderMutation,
  }),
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
