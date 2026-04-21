/* eslint-disable */
import * as types from './graphql.js'
import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core'

/**
 * Map of all GraphQL operations in the project.
 *
 * This map has several performance disadvantages:
 * 1. It is not tree-shakeable, so it will include all operations in the project.
 * 2. It is not minifiable, so the string of a GraphQL query will be multiple times inside the bundle.
 * 3. It does not support dead code elimination, so it will add unused operations.
 *
 * Therefore it is highly recommended to use the babel or swc plugin for production.
 * Learn more about it here: https://the-guild.dev/graphql/codegen/plugins/presets/preset-client#reducing-bundle-size
 */
type Documents = {
  '\n  query FetchSubtree($rootId: UUID) {\n    fetchSubtree(pRootId: $rootId) {\n      nodes {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n': typeof types.FetchSubtreeDocument
  '\n  mutation AddTreeNode(\n    $parentId: UUID\n    $slug: String!\n    $orderIndex: String\n    $metadata: JSON\n    $documentId: UUID\n  ) {\n    addTreeNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n        pDocumentId: $documentId\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n': typeof types.AddTreeNodeDocument
  '\n  mutation MoveTreeNode(\n    $nodeId: UUID!\n    $newParentId: UUID\n    $newOrderIndex: String\n  ) {\n    moveTreeNode(\n      input: {\n        pNodeId: $nodeId\n        pNewParentId: $newParentId\n        pNewOrderIndex: $newOrderIndex\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n': typeof types.MoveTreeNodeDocument
  '\n  mutation ReorderTreeNode($nodeId: UUID!, $newOrderIndex: String!) {\n    reorderTreeNode(\n      input: { pNodeId: $nodeId, pNewOrderIndex: $newOrderIndex }\n    ) {\n      result {\n        rowId\n        orderIndex\n        sortPath\n      }\n    }\n  }\n': typeof types.ReorderTreeNodeDocument
  '\n  mutation DeleteTreeNode($nodeId: UUID!) {\n    deleteTreeNode(input: { pNodeId: $nodeId }) {\n      result\n    }\n  }\n': typeof types.DeleteTreeNodeDocument
}
const documents: Documents = {
  '\n  query FetchSubtree($rootId: UUID) {\n    fetchSubtree(pRootId: $rootId) {\n      nodes {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n':
    types.FetchSubtreeDocument,
  '\n  mutation AddTreeNode(\n    $parentId: UUID\n    $slug: String!\n    $orderIndex: String\n    $metadata: JSON\n    $documentId: UUID\n  ) {\n    addTreeNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n        pDocumentId: $documentId\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n':
    types.AddTreeNodeDocument,
  '\n  mutation MoveTreeNode(\n    $nodeId: UUID!\n    $newParentId: UUID\n    $newOrderIndex: String\n  ) {\n    moveTreeNode(\n      input: {\n        pNodeId: $nodeId\n        pNewParentId: $newParentId\n        pNewOrderIndex: $newOrderIndex\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n':
    types.MoveTreeNodeDocument,
  '\n  mutation ReorderTreeNode($nodeId: UUID!, $newOrderIndex: String!) {\n    reorderTreeNode(\n      input: { pNodeId: $nodeId, pNewOrderIndex: $newOrderIndex }\n    ) {\n      result {\n        rowId\n        orderIndex\n        sortPath\n      }\n    }\n  }\n':
    types.ReorderTreeNodeDocument,
  '\n  mutation DeleteTreeNode($nodeId: UUID!) {\n    deleteTreeNode(input: { pNodeId: $nodeId }) {\n      result\n    }\n  }\n':
    types.DeleteTreeNodeDocument,
}

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 *
 *
 * @example
 * ```ts
 * const query = graphql(`query GetUser($id: ID!) { user(id: $id) { name } }`);
 * ```
 *
 * The query argument is unknown!
 * Please regenerate the types.
 */
export function graphql(source: string): unknown

/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query FetchSubtree($rootId: UUID) {\n    fetchSubtree(pRootId: $rootId) {\n      nodes {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n',
): (typeof documents)['\n  query FetchSubtree($rootId: UUID) {\n    fetchSubtree(pRootId: $rootId) {\n      nodes {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation AddTreeNode(\n    $parentId: UUID\n    $slug: String!\n    $orderIndex: String\n    $metadata: JSON\n    $documentId: UUID\n  ) {\n    addTreeNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n        pDocumentId: $documentId\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation AddTreeNode(\n    $parentId: UUID\n    $slug: String!\n    $orderIndex: String\n    $metadata: JSON\n    $documentId: UUID\n  ) {\n    addTreeNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n        pDocumentId: $documentId\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation MoveTreeNode(\n    $nodeId: UUID!\n    $newParentId: UUID\n    $newOrderIndex: String\n  ) {\n    moveTreeNode(\n      input: {\n        pNodeId: $nodeId\n        pNewParentId: $newParentId\n        pNewOrderIndex: $newOrderIndex\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation MoveTreeNode(\n    $nodeId: UUID!\n    $newParentId: UUID\n    $newOrderIndex: String\n  ) {\n    moveTreeNode(\n      input: {\n        pNodeId: $nodeId\n        pNewParentId: $newParentId\n        pNewOrderIndex: $newOrderIndex\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        sortPath\n        metadata\n        documentId\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation ReorderTreeNode($nodeId: UUID!, $newOrderIndex: String!) {\n    reorderTreeNode(\n      input: { pNodeId: $nodeId, pNewOrderIndex: $newOrderIndex }\n    ) {\n      result {\n        rowId\n        orderIndex\n        sortPath\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation ReorderTreeNode($nodeId: UUID!, $newOrderIndex: String!) {\n    reorderTreeNode(\n      input: { pNodeId: $nodeId, pNewOrderIndex: $newOrderIndex }\n    ) {\n      result {\n        rowId\n        orderIndex\n        sortPath\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation DeleteTreeNode($nodeId: UUID!) {\n    deleteTreeNode(input: { pNodeId: $nodeId }) {\n      result\n    }\n  }\n',
): (typeof documents)['\n  mutation DeleteTreeNode($nodeId: UUID!) {\n    deleteTreeNode(input: { pNodeId: $nodeId }) {\n      result\n    }\n  }\n']

export function graphql(source: string) {
  return (documents as any)[source] ?? {}
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> =
  TDocumentNode extends DocumentNode<infer TType, any> ? TType : never
