import type { ResultOf, VariablesOf } from '@graphql-typed-document-node/core'

import * as z from 'zod'

import type { GraphQLClient } from '#graphql/client.js'

import {
  SymbolChildOrdersQuery,
  TemplateChildOrdersQuery,
  TreeChildOrdersQuery,
} from '#graphql/operations.js'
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

/** The four trees select the same columns under their own type names; one union covers them. */
type RawRow =
  | NodesOf<ResultOf<typeof DocumentSubtreeQuery>['fetchSubtree']>
  | NodesOf<ResultOf<typeof SymbolSubtreeQuery>['fetchSymbolSubtree']>
  | NodesOf<ResultOf<typeof TemplateSubtreeQuery>['fetchTemplateSubtree']>
  | NodesOf<ResultOf<typeof AssetSubtreeQuery>['fetchAssetSubtree']>

type Duplicated =
  | ResultRowOf<
      ResultOf<typeof DuplicateDocumentNodeMutation>['duplicateTreeNode']
    >
  | ResultRowOf<
      ResultOf<typeof DuplicateSymbolNodeMutation>['duplicateSymbolNode']
    >
  | ResultRowOf<
      ResultOf<typeof DuplicateTemplateNodeMutation>['duplicateTemplateNode']
    >

type ResultRowOf<T> = T extends { result?: infer R } ? NonNullable<R> : never

type AddedFolder =
  | ResultRowOf<ResultOf<typeof AddDocumentFolderMutation>['addTreeNode']>
  | ResultRowOf<ResultOf<typeof AddSymbolFolderMutation>['addSymbolNode']>
  | ResultRowOf<ResultOf<typeof AddTemplateFolderMutation>['addTemplateNode']>
  | ResultRowOf<ResultOf<typeof AddAssetFolderMutation>['addAssetNode']>

/** The page tree's mutations stand in for all four: each tree's document declares the same variables, and a drift fails to typecheck below. */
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
  rename: (
    gql: GraphQLClient,
    args: VariablesOf<typeof RenameDocumentNodeMutation>,
  ) => Promise<unknown>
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

function orders(nodes: readonly ({ orderIndex: string } | null)[]) {
  return nodes.flatMap((node) => (node ? [node.orderIndex] : []))
}

export const TREES: Record<TreeName, TreeDescriptor> = {
  page: {
    scope: 'content',
    folderSlug: 'forbidden',
    subtree: async (gql, rootId) =>
      (await gql(DocumentSubtreeQuery, { rootId })).fetchSubtree?.nodes ?? [],
    childOrders: async (gql, parentId) =>
      orders(
        (await gql(TreeChildOrdersQuery, { parentId })).treeChildren?.nodes ??
          [],
      ),
    move: (gql, args) => gql(MoveDocumentNodeMutation, args),
    rename: (gql, args) => gql(RenameDocumentNodeMutation, args),
    reslug: (gql, args) => gql(ReslugDocumentNodeMutation, args),
    remove: (gql, args) => gql(DeleteDocumentNodeMutation, args),
    addFolder: async (gql, args) =>
      (await gql(AddDocumentFolderMutation, args)).addTreeNode?.result ?? null,
    update: (gql, args) => gql(UpdateDocumentNodeMutation, args),
    duplicate: async (gql, args) =>
      (await gql(DuplicateDocumentNodeMutation, args)).duplicateTreeNode
        ?.result ?? null,
  },
  symbol: {
    scope: 'content',
    folderSlug: 'optional',
    subtree: async (gql, rootId) =>
      (await gql(SymbolSubtreeQuery, { rootId })).fetchSymbolSubtree?.nodes ??
      [],
    childOrders: async (gql, parentId) =>
      orders(
        (await gql(SymbolChildOrdersQuery, { parentId })).symbolChildren
          ?.nodes ?? [],
      ),
    move: (gql, args) => gql(MoveSymbolNodeMutation, args),
    rename: (gql, args) => gql(RenameSymbolNodeMutation, args),
    reslug: (gql, args) => gql(ReslugSymbolNodeMutation, args),
    remove: (gql, args) => gql(DeleteSymbolNodeMutation, args),
    addFolder: async (gql, args) =>
      (await gql(AddSymbolFolderMutation, args)).addSymbolNode?.result ?? null,
    update: (gql, args) => gql(UpdateSymbolNodeMutation, args),
    duplicate: async (gql, args) =>
      (await gql(DuplicateSymbolNodeMutation, args)).duplicateSymbolNode
        ?.result ?? null,
  },
  template: {
    scope: 'content',
    folderSlug: 'optional',
    subtree: async (gql, rootId) =>
      (await gql(TemplateSubtreeQuery, { rootId })).fetchTemplateSubtree
        ?.nodes ?? [],
    childOrders: async (gql, parentId) =>
      orders(
        (await gql(TemplateChildOrdersQuery, { parentId })).templateChildren
          ?.nodes ?? [],
      ),
    move: (gql, args) => gql(MoveTemplateNodeMutation, args),
    rename: (gql, args) => gql(RenameTemplateNodeMutation, args),
    reslug: (gql, args) => gql(ReslugTemplateNodeMutation, args),
    remove: (gql, args) => gql(DeleteTemplateNodeMutation, args),
    addFolder: async (gql, args) =>
      (await gql(AddTemplateFolderMutation, args)).addTemplateNode?.result ??
      null,
    update: (gql, args) => gql(UpdateTemplateNodeMutation, args),
    duplicate: async (gql, args) =>
      (await gql(DuplicateTemplateNodeMutation, args)).duplicateTemplateNode
        ?.result ?? null,
  },
  asset: {
    scope: 'asset',
    folderSlug: 'optional',
    subtree: async (gql, rootId) =>
      (await gql(AssetSubtreeQuery, { rootId })).fetchAssetSubtree?.nodes ?? [],
    childOrders: async (gql, parentId) =>
      orders(
        (await gql(AssetChildOrdersQuery, { parentId })).assetChildren?.nodes ??
          [],
      ),
    move: (gql, args) => gql(MoveAssetNodeMutation, args),
    rename: (gql, args) => gql(RenameAssetNodeMutation, args),
    reslug: (gql, args) => gql(ReslugAssetNodeMutation, args),
    remove: (gql, args) => gql(DeleteAssetNodeMutation, args),
    addFolder: async (gql, args) =>
      (await gql(AddAssetFolderMutation, args)).addAssetNode?.result ?? null,
  },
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
