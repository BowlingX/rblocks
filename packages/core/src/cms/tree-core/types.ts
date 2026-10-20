import type { TypedDocumentNode } from '@apollo/client'
import type { MessageDescriptor } from 'react-intl'

import type { TreeDataSource, TreeNode } from '#ui/tree/tree-data-source.js'

// oxlint-disable-next-line typescript/no-explicit-any
export type AnyTreeDocument = TypedDocumentNode<any, any>

export type ResultOf<T> =
  T extends TypedDocumentNode<infer R, infer _Variables> ? R : never
export type VariablesOf<T> =
  T extends TypedDocumentNode<infer _Result, infer V> ? V : never

export interface TreeRowLike {
  __typename?: string
  rowId: string
  parentId?: string | null
  slug?: string | null
  slugPath?: string | null
  orderIndex: string
  sortPath: string
  name: string
  nodeType: string
  type?: string | null
  documentId?: string | null
  icon?: string | null
}

export interface AddNodeOpts {
  name?: string
  type?: string | null
  documentId?: string
  nodeType?: string
}

export interface AddVariablesInput {
  parentId: string | null
  slug: string
  name: string
  type: string | null
  documentId: string | null
  nodeType: string
}

export interface OptimisticRowFields {
  rowId: string
  parentId: string | null
  slug: string
  orderIndex: string
  sortPath: string
  name: string
  nodeType: string
  slugPath: string | null
  type: string | null
  documentId: string | null
  icon?: string | null
}

export interface TreeChange<TRow> {
  event: string
  id?: string | null
  row?: TRow | null
}

export interface TreeMutationMessages {
  addFailed: MessageDescriptor
  moveFailed: MessageDescriptor
  reorderFailed: MessageDescriptor
  deleteFailed: MessageDescriptor
  renameFailed: MessageDescriptor
}

export interface FolderVariables {
  parentId: string | null
  name: string
}

export interface CreatedFolder {
  created?: { result?: { rowId: string } | null } | null
}

export interface TreeOperations {
  fetchSubtree: AnyTreeDocument
  add: AnyTreeDocument
  addFolder: TypedDocumentNode<CreatedFolder, FolderVariables>
  move: AnyTreeDocument
  reorder: AnyTreeDocument
  remove: AnyTreeDocument
  rename: AnyTreeDocument
  subscription: AnyTreeDocument
}

export interface TreeDescriptor<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
> {
  operations: TOps
  createDataSource: (nodes: TRow[]) => TreeDataSource<TNode>
  readSubtreeRows: (
    data: ResultOf<TOps['fetchSubtree']> | null | undefined,
  ) => TRow[] | undefined
  writeSubtreeRows: (
    data: ResultOf<TOps['fetchSubtree']>,
    rows: TRow[],
  ) => ResultOf<TOps['fetchSubtree']>
  readChange: (
    data: ResultOf<TOps['subscription']> | null | undefined,
  ) => TreeChange<TRow> | null
  computeOptimisticSlugPath?: (
    nodes: TRow[],
    parentId: string | null,
    slug: string,
  ) => string | null
  buildAddVariables: (input: AddVariablesInput) => VariablesOf<TOps['add']>
  buildAddOptimistic: (fields: OptimisticRowFields) => ResultOf<TOps['add']>
  readAddedRow: (data: ResultOf<TOps['add']> | null | undefined) => TRow | null
  buildMoveVariables: (
    nodeId: string,
    newParentId: string | null,
    newOrderIndex: string,
  ) => VariablesOf<TOps['move']>
  buildMoveOptimistic: (fields: OptimisticRowFields) => ResultOf<TOps['move']>
  buildReorderVariables: (
    nodeId: string,
    newOrderIndex: string,
  ) => VariablesOf<TOps['reorder']>
  buildDeleteVariables: (nodeId: string) => VariablesOf<TOps['remove']>
  buildDeleteOptimistic: (nodeId: string) => ResultOf<TOps['remove']>
  buildRenameVariables: (
    nodeId: string,
    name: string,
  ) => VariablesOf<TOps['rename']>
  buildRenameOptimistic: (row: TRow, name: string) => ResultOf<TOps['rename']>
  messages: TreeMutationMessages
}

/** The part of a tree descriptor that reads its cached whole-tree query. */
export type SubtreeSource<
  TOps extends TreeOperations = TreeOperations,
  TRow extends TreeRowLike = TreeRowLike,
  TNode extends TreeNode = TreeNode,
> = Pick<TreeDescriptor<TOps, TRow, TNode>, 'operations' | 'readSubtreeRows'>

export interface TreeNodeCommands<TRow> {
  /** Variables: `rowId`, `name`, `slug` (null keeps it), `icon`. */
  update: AnyTreeDocument
  /** Variables: `rowId`, `orderIndex`. */
  duplicate: AnyTreeDocument
  // oxlint-disable-next-line typescript/no-explicit-any
  readDuplicatedRow: (data: any) => TRow | null
}

/** A tree whose nodes can be edited in the settings dialog and duplicated (pages, symbols, templates). */
export type CommandTreeDescriptor<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
> = TreeDescriptor<TOps, TRow, TNode> & { commands: TreeNodeCommands<TRow> }

export function defineTreeDescriptor<
  TOps extends TreeOperations,
  TRow extends TreeRowLike,
  TNode extends TreeNode,
>(descriptor: TreeDescriptor<TOps, TRow, TNode>) {
  return descriptor
}
