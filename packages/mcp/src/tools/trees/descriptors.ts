import type { ResultOf, VariablesOf } from '@graphql-typed-document-node/core'

import { z } from 'zod'

import type { GraphQLClient } from '../../graphql/client.js'

import {
  SymbolChildOrdersQuery,
  TemplateChildOrdersQuery,
  TreeChildOrdersQuery,
} from '../../graphql/operations.js'
import { STAMP_SHAPE, stampOf } from '../stamps.js'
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

type FolderOf<T> = T extends { result?: infer R } ? NonNullable<R> : never

type AddedFolder =
  | FolderOf<ResultOf<typeof AddDocumentFolderMutation>['addTreeNode']>
  | FolderOf<ResultOf<typeof AddSymbolFolderMutation>['addSymbolNode']>
  | FolderOf<ResultOf<typeof AddTemplateFolderMutation>['addTemplateNode']>
  | FolderOf<ResultOf<typeof AddAssetFolderMutation>['addAssetNode']>

/** The page tree's mutations stand in for all four: each tree's document declares the same variables, and a drift fails to typecheck below. */
interface TreeDescriptor {
  scope: 'content' | 'asset'
  /** Page folders are URL-transparent and take none; the other trees require one. */
  folderSlug: 'required' | 'forbidden'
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
  },
  symbol: {
    scope: 'content',
    folderSlug: 'required',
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
  },
  template: {
    scope: 'content',
    folderSlug: 'required',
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
  },
  asset: {
    scope: 'asset',
    folderSlug: 'required',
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
            isFolder: FOLDER_TYPENAMES.has(node.__typename),
            ...stampOf(node),
          },
        ]
      : [],
  )
}
