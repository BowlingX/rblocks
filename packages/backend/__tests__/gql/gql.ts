import type { TypedDocumentNode as DocumentNode } from '@graphql-typed-document-node/core'

/* eslint-disable */
import * as types from './graphql.js'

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
  '\n  query FetchAuditLogs {\n    auditLogs(orderBy: [CREATED_AT_DESC], first: 50) {\n      nodes {\n        ... on AuditPageDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          slugPath\n          oldSlug\n          oldParentId\n        }\n        ... on AuditSymbolDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          nodeType\n          documentId\n        }\n        ... on AuditTemplateDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          nodeType\n        }\n        ... on AuditDocumentDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          documentId\n          status\n          publishAction\n        }\n      }\n    }\n  }\n': typeof types.FetchAuditLogsDocument
  '\n  mutation AuditAddTreeNode($slug: String!) {\n    addTreeNode(input: { pSlug: $slug }) {\n      result {\n        rowId\n      }\n    }\n  }\n': typeof types.AuditAddTreeNodeDocument
  '\n  mutation AuditMoveTreeNode($nodeId: UUID!, $newParentId: UUID) {\n    moveTreeNode(input: { pNodeId: $nodeId, pNewParentId: $newParentId }) {\n      result {\n        rowId\n      }\n    }\n  }\n': typeof types.AuditMoveTreeNodeDocument
  '\n  mutation AuditDeleteTreeNode($nodeId: UUID!) {\n    deleteTreeNode(input: { pNodeId: $nodeId }) {\n      result\n    }\n  }\n': typeof types.AuditDeleteTreeNodeDocument
  '\n  query IsAuthenticated {\n    isAuthenticated\n  }\n': typeof types.IsAuthenticatedDocument
  '\n  query CurrentUserId {\n    currentUserId\n  }\n': typeof types.CurrentUserIdDocument
  '\n  mutation AddTreeNode(\n    $parentId: UUID\n    $slug: String!\n    $documentId: UUID\n    $orderIndex: String\n    $metadata: JSON\n  ) {\n    addTreeNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pDocumentId: $documentId\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        path\n        orderIndex\n        metadata\n        documentId\n      }\n    }\n  }\n': typeof types.AddTreeNodeDocument
  '\n  mutation MoveTreeNode(\n    $nodeId: UUID!\n    $newParentId: UUID\n    $newOrderIndex: String\n  ) {\n    moveTreeNode(\n      input: {\n        pNodeId: $nodeId\n        pNewParentId: $newParentId\n        pNewOrderIndex: $newOrderIndex\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        path\n      }\n    }\n  }\n': typeof types.MoveTreeNodeDocument
  '\n  query FetchSubtree($rootId: UUID) {\n    fetchSubtree(pRootId: $rootId) {\n      nodes {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        metadata\n        documentId\n      }\n    }\n  }\n': typeof types.FetchSubtreeDocument
  '\n  query ResolveTreePath($urlPath: String!) {\n    resolveTreePath(pUrlPath: $urlPath) {\n      rowId\n      slug\n      slugPath\n      documentId\n      metadata\n    }\n  }\n': typeof types.ResolveTreePathDocument
  '\n  mutation CreateDoc($data: Base64EncodedBinary!) {\n    createDocument(input: { document: { data: $data } }) {\n      document {\n        rowId\n        status\n      }\n    }\n  }\n': typeof types.CreateDocDocument
  '\n  mutation PublishDoc($documentId: UUID!) {\n    publishDocument(input: { pDocumentId: $documentId }) {\n      result {\n        rowId\n        status\n        publishedBy\n      }\n    }\n  }\n': typeof types.PublishDocDocument
  '\n  mutation UnpublishDoc($documentId: UUID!) {\n    unpublishDocument(input: { pDocumentId: $documentId }) {\n      result {\n        rowId\n        status\n        publishedData\n        publishedAt\n      }\n    }\n  }\n': typeof types.UnpublishDocDocument
  '\n  mutation ScheduleDoc($documentId: UUID!, $scheduledAt: Datetime!) {\n    scheduleDocument(\n      input: { pDocumentId: $documentId, pScheduledAt: $scheduledAt }\n    ) {\n      result {\n        rowId\n        scheduledAt\n      }\n    }\n  }\n': typeof types.ScheduleDocDocument
  '\n  query ResolvePublishedPage($slugPath: String!) {\n    resolvePublishedPage(slugPath: $slugPath) {\n      rowId\n      slug\n      slugPath\n      resolvedDocument\n    }\n  }\n': typeof types.ResolvePublishedPageDocument
  '\n  query ResolvePage($slugPath: String!) {\n    resolvePage(slugPath: $slugPath) {\n      rowId\n      slug\n      slugPath\n      resolvedDocument\n    }\n  }\n': typeof types.ResolvePageDocument
  '\n        mutation ResolveCreateDoc($data: Base64EncodedBinary!) {\n          createDocument(input: { document: { data: $data } }) {\n            document {\n              rowId\n            }\n          }\n        }\n      ': typeof types.ResolveCreateDocDocument
  '\n        mutation ResolveAddPage($slug: String!, $documentId: UUID) {\n          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {\n            result {\n              rowId\n            }\n          }\n        }\n      ': typeof types.ResolveAddPageDocument
  '\n        mutation ResolvePublish($documentId: UUID!) {\n          publishDocument(input: { pDocumentId: $documentId }) {\n            result {\n              status\n            }\n          }\n        }\n      ': typeof types.ResolvePublishDocument
  '\n        query AnonymousDocQuery {\n          documents {\n            nodes {\n              rowId\n              status\n            }\n          }\n        }\n      ': typeof types.AnonymousDocQueryDocument
  '\n      mutation SymResCreateDoc($data: Base64EncodedBinary!, $rowId: UUID) {\n        createDocument(input: { document: { data: $data, rowId: $rowId } }) {\n          document {\n            rowId\n          }\n        }\n      }\n    ': typeof types.SymResCreateDocDocument
  '\n      mutation SymResPublish($documentId: UUID!) {\n        publishDocument(input: { pDocumentId: $documentId }) {\n          result {\n            status\n          }\n        }\n      }\n    ': typeof types.SymResPublishDocument
  '\n  query SymResPublishedPage($slugPath: String!) {\n    resolvePublishedPage(slugPath: $slugPath) {\n      rowId\n      slug\n      resolvedDocument\n    }\n  }\n': typeof types.SymResPublishedPageDocument
  '\n  query SymResPublishedSymbol($slugPath: String!) {\n    resolvePublishedSymbol(slugPath: $slugPath) {\n      ... on Symbol {\n        rowId\n        slug\n        resolvedDocument\n      }\n    }\n  }\n': typeof types.SymResPublishedSymbolDocument
  '\n  query SymResSymbol($slugPath: String!) {\n    resolveSymbol(slugPath: $slugPath) {\n      ... on Symbol {\n        rowId\n        slug\n        resolvedDocument\n      }\n    }\n  }\n': typeof types.SymResSymbolDocument
  '\n        mutation SymResAddPage($slug: String!, $documentId: UUID) {\n          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {\n            result {\n              rowId\n            }\n          }\n        }\n      ': typeof types.SymResAddPageDocument
  '\n        mutation SymResAddSymbol(\n          $parentId: UUID\n          $slug: String!\n          $documentId: UUID\n        ) {\n          addSymbolNode(\n            input: {\n              pParentId: $parentId\n              pSlug: $slug\n              pNodeType: "symbol"\n              pDocumentId: $documentId\n            }\n          ) {\n            result {\n              ... on Symbol {\n                rowId\n                slugPath\n              }\n            }\n          }\n        }\n      ': typeof types.SymResAddSymbolDocument
  '\n        mutation SymResAddFolder($slug: String!) {\n          addSymbolNode(input: { pSlug: $slug, pNodeType: "folder" }) {\n            result {\n              ... on SymbolFolder {\n                rowId\n              }\n            }\n          }\n        }\n      ': typeof types.SymResAddFolderDocument
  '\n  mutation AddSymbolNode(\n    $parentId: UUID\n    $slug: String!\n    $nodeType: String\n    $documentId: UUID\n    $orderIndex: String\n    $metadata: JSON\n  ) {\n    addSymbolNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pNodeType: $nodeType\n        pDocumentId: $documentId\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n      }\n    ) {\n      result {\n        ... on SymbolFolder {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          metadata\n        }\n        ... on Symbol {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          documentId\n          metadata\n        }\n      }\n    }\n  }\n': typeof types.AddSymbolNodeDocument
  '\n  query FetchSymbolSubtree($rootId: UUID) {\n    fetchSymbolSubtree(pRootId: $rootId) {\n      nodes {\n        ... on SymbolFolder {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n        }\n        ... on Symbol {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          documentId\n        }\n      }\n    }\n  }\n': typeof types.FetchSymbolSubtreeDocument
  '\n  query ResolveSymbolPath($urlPath: String!) {\n    resolveSymbolPath(pUrlPath: $urlPath) {\n      ... on SymbolFolder {\n        rowId\n        slug\n        nodeType\n      }\n      ... on Symbol {\n        rowId\n        slug\n        nodeType\n        documentId\n      }\n    }\n  }\n': typeof types.ResolveSymbolPathDocument
  '\n        mutation CreateSymbolDoc($data: Base64EncodedBinary!) {\n          createDocument(input: { document: { data: $data } }) {\n            document {\n              rowId\n            }\n          }\n        }\n      ': typeof types.CreateSymbolDocDocument
}
const documents: Documents = {
  '\n  query FetchAuditLogs {\n    auditLogs(orderBy: [CREATED_AT_DESC], first: 50) {\n      nodes {\n        ... on AuditPageDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          slugPath\n          oldSlug\n          oldParentId\n        }\n        ... on AuditSymbolDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          nodeType\n          documentId\n        }\n        ... on AuditTemplateDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          nodeType\n        }\n        ... on AuditDocumentDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          documentId\n          status\n          publishAction\n        }\n      }\n    }\n  }\n':
    types.FetchAuditLogsDocument,
  '\n  mutation AuditAddTreeNode($slug: String!) {\n    addTreeNode(input: { pSlug: $slug }) {\n      result {\n        rowId\n      }\n    }\n  }\n':
    types.AuditAddTreeNodeDocument,
  '\n  mutation AuditMoveTreeNode($nodeId: UUID!, $newParentId: UUID) {\n    moveTreeNode(input: { pNodeId: $nodeId, pNewParentId: $newParentId }) {\n      result {\n        rowId\n      }\n    }\n  }\n':
    types.AuditMoveTreeNodeDocument,
  '\n  mutation AuditDeleteTreeNode($nodeId: UUID!) {\n    deleteTreeNode(input: { pNodeId: $nodeId }) {\n      result\n    }\n  }\n':
    types.AuditDeleteTreeNodeDocument,
  '\n  query IsAuthenticated {\n    isAuthenticated\n  }\n':
    types.IsAuthenticatedDocument,
  '\n  query CurrentUserId {\n    currentUserId\n  }\n':
    types.CurrentUserIdDocument,
  '\n  mutation AddTreeNode(\n    $parentId: UUID\n    $slug: String!\n    $documentId: UUID\n    $orderIndex: String\n    $metadata: JSON\n  ) {\n    addTreeNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pDocumentId: $documentId\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        path\n        orderIndex\n        metadata\n        documentId\n      }\n    }\n  }\n':
    types.AddTreeNodeDocument,
  '\n  mutation MoveTreeNode(\n    $nodeId: UUID!\n    $newParentId: UUID\n    $newOrderIndex: String\n  ) {\n    moveTreeNode(\n      input: {\n        pNodeId: $nodeId\n        pNewParentId: $newParentId\n        pNewOrderIndex: $newOrderIndex\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        path\n      }\n    }\n  }\n':
    types.MoveTreeNodeDocument,
  '\n  query FetchSubtree($rootId: UUID) {\n    fetchSubtree(pRootId: $rootId) {\n      nodes {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        metadata\n        documentId\n      }\n    }\n  }\n':
    types.FetchSubtreeDocument,
  '\n  query ResolveTreePath($urlPath: String!) {\n    resolveTreePath(pUrlPath: $urlPath) {\n      rowId\n      slug\n      slugPath\n      documentId\n      metadata\n    }\n  }\n':
    types.ResolveTreePathDocument,
  '\n  mutation CreateDoc($data: Base64EncodedBinary!) {\n    createDocument(input: { document: { data: $data } }) {\n      document {\n        rowId\n        status\n      }\n    }\n  }\n':
    types.CreateDocDocument,
  '\n  mutation PublishDoc($documentId: UUID!) {\n    publishDocument(input: { pDocumentId: $documentId }) {\n      result {\n        rowId\n        status\n        publishedBy\n      }\n    }\n  }\n':
    types.PublishDocDocument,
  '\n  mutation UnpublishDoc($documentId: UUID!) {\n    unpublishDocument(input: { pDocumentId: $documentId }) {\n      result {\n        rowId\n        status\n        publishedData\n        publishedAt\n      }\n    }\n  }\n':
    types.UnpublishDocDocument,
  '\n  mutation ScheduleDoc($documentId: UUID!, $scheduledAt: Datetime!) {\n    scheduleDocument(\n      input: { pDocumentId: $documentId, pScheduledAt: $scheduledAt }\n    ) {\n      result {\n        rowId\n        scheduledAt\n      }\n    }\n  }\n':
    types.ScheduleDocDocument,
  '\n  query ResolvePublishedPage($slugPath: String!) {\n    resolvePublishedPage(slugPath: $slugPath) {\n      rowId\n      slug\n      slugPath\n      resolvedDocument\n    }\n  }\n':
    types.ResolvePublishedPageDocument,
  '\n  query ResolvePage($slugPath: String!) {\n    resolvePage(slugPath: $slugPath) {\n      rowId\n      slug\n      slugPath\n      resolvedDocument\n    }\n  }\n':
    types.ResolvePageDocument,
  '\n        mutation ResolveCreateDoc($data: Base64EncodedBinary!) {\n          createDocument(input: { document: { data: $data } }) {\n            document {\n              rowId\n            }\n          }\n        }\n      ':
    types.ResolveCreateDocDocument,
  '\n        mutation ResolveAddPage($slug: String!, $documentId: UUID) {\n          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {\n            result {\n              rowId\n            }\n          }\n        }\n      ':
    types.ResolveAddPageDocument,
  '\n        mutation ResolvePublish($documentId: UUID!) {\n          publishDocument(input: { pDocumentId: $documentId }) {\n            result {\n              status\n            }\n          }\n        }\n      ':
    types.ResolvePublishDocument,
  '\n        query AnonymousDocQuery {\n          documents {\n            nodes {\n              rowId\n              status\n            }\n          }\n        }\n      ':
    types.AnonymousDocQueryDocument,
  '\n      mutation SymResCreateDoc($data: Base64EncodedBinary!, $rowId: UUID) {\n        createDocument(input: { document: { data: $data, rowId: $rowId } }) {\n          document {\n            rowId\n          }\n        }\n      }\n    ':
    types.SymResCreateDocDocument,
  '\n      mutation SymResPublish($documentId: UUID!) {\n        publishDocument(input: { pDocumentId: $documentId }) {\n          result {\n            status\n          }\n        }\n      }\n    ':
    types.SymResPublishDocument,
  '\n  query SymResPublishedPage($slugPath: String!) {\n    resolvePublishedPage(slugPath: $slugPath) {\n      rowId\n      slug\n      resolvedDocument\n    }\n  }\n':
    types.SymResPublishedPageDocument,
  '\n  query SymResPublishedSymbol($slugPath: String!) {\n    resolvePublishedSymbol(slugPath: $slugPath) {\n      ... on Symbol {\n        rowId\n        slug\n        resolvedDocument\n      }\n    }\n  }\n':
    types.SymResPublishedSymbolDocument,
  '\n  query SymResSymbol($slugPath: String!) {\n    resolveSymbol(slugPath: $slugPath) {\n      ... on Symbol {\n        rowId\n        slug\n        resolvedDocument\n      }\n    }\n  }\n':
    types.SymResSymbolDocument,
  '\n        mutation SymResAddPage($slug: String!, $documentId: UUID) {\n          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {\n            result {\n              rowId\n            }\n          }\n        }\n      ':
    types.SymResAddPageDocument,
  '\n        mutation SymResAddSymbol(\n          $parentId: UUID\n          $slug: String!\n          $documentId: UUID\n        ) {\n          addSymbolNode(\n            input: {\n              pParentId: $parentId\n              pSlug: $slug\n              pNodeType: "symbol"\n              pDocumentId: $documentId\n            }\n          ) {\n            result {\n              ... on Symbol {\n                rowId\n                slugPath\n              }\n            }\n          }\n        }\n      ':
    types.SymResAddSymbolDocument,
  '\n        mutation SymResAddFolder($slug: String!) {\n          addSymbolNode(input: { pSlug: $slug, pNodeType: "folder" }) {\n            result {\n              ... on SymbolFolder {\n                rowId\n              }\n            }\n          }\n        }\n      ':
    types.SymResAddFolderDocument,
  '\n  mutation AddSymbolNode(\n    $parentId: UUID\n    $slug: String!\n    $nodeType: String\n    $documentId: UUID\n    $orderIndex: String\n    $metadata: JSON\n  ) {\n    addSymbolNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pNodeType: $nodeType\n        pDocumentId: $documentId\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n      }\n    ) {\n      result {\n        ... on SymbolFolder {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          metadata\n        }\n        ... on Symbol {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          documentId\n          metadata\n        }\n      }\n    }\n  }\n':
    types.AddSymbolNodeDocument,
  '\n  query FetchSymbolSubtree($rootId: UUID) {\n    fetchSymbolSubtree(pRootId: $rootId) {\n      nodes {\n        ... on SymbolFolder {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n        }\n        ... on Symbol {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          documentId\n        }\n      }\n    }\n  }\n':
    types.FetchSymbolSubtreeDocument,
  '\n  query ResolveSymbolPath($urlPath: String!) {\n    resolveSymbolPath(pUrlPath: $urlPath) {\n      ... on SymbolFolder {\n        rowId\n        slug\n        nodeType\n      }\n      ... on Symbol {\n        rowId\n        slug\n        nodeType\n        documentId\n      }\n    }\n  }\n':
    types.ResolveSymbolPathDocument,
  '\n        mutation CreateSymbolDoc($data: Base64EncodedBinary!) {\n          createDocument(input: { document: { data: $data } }) {\n            document {\n              rowId\n            }\n          }\n        }\n      ':
    types.CreateSymbolDocDocument,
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
  source: '\n  query FetchAuditLogs {\n    auditLogs(orderBy: [CREATED_AT_DESC], first: 50) {\n      nodes {\n        ... on AuditPageDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          slugPath\n          oldSlug\n          oldParentId\n        }\n        ... on AuditSymbolDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          nodeType\n          documentId\n        }\n        ... on AuditTemplateDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          nodeType\n        }\n        ... on AuditDocumentDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          documentId\n          status\n          publishAction\n        }\n      }\n    }\n  }\n',
): (typeof documents)['\n  query FetchAuditLogs {\n    auditLogs(orderBy: [CREATED_AT_DESC], first: 50) {\n      nodes {\n        ... on AuditPageDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          slugPath\n          oldSlug\n          oldParentId\n        }\n        ... on AuditSymbolDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          nodeType\n          documentId\n        }\n        ... on AuditTemplateDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          slug\n          nodeType\n        }\n        ... on AuditDocumentDetail {\n          rowId\n          action\n          entityType\n          entityId\n          userId\n          documentId\n          status\n          publishAction\n        }\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation AuditAddTreeNode($slug: String!) {\n    addTreeNode(input: { pSlug: $slug }) {\n      result {\n        rowId\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation AuditAddTreeNode($slug: String!) {\n    addTreeNode(input: { pSlug: $slug }) {\n      result {\n        rowId\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation AuditMoveTreeNode($nodeId: UUID!, $newParentId: UUID) {\n    moveTreeNode(input: { pNodeId: $nodeId, pNewParentId: $newParentId }) {\n      result {\n        rowId\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation AuditMoveTreeNode($nodeId: UUID!, $newParentId: UUID) {\n    moveTreeNode(input: { pNodeId: $nodeId, pNewParentId: $newParentId }) {\n      result {\n        rowId\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation AuditDeleteTreeNode($nodeId: UUID!) {\n    deleteTreeNode(input: { pNodeId: $nodeId }) {\n      result\n    }\n  }\n',
): (typeof documents)['\n  mutation AuditDeleteTreeNode($nodeId: UUID!) {\n    deleteTreeNode(input: { pNodeId: $nodeId }) {\n      result\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query IsAuthenticated {\n    isAuthenticated\n  }\n',
): (typeof documents)['\n  query IsAuthenticated {\n    isAuthenticated\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query CurrentUserId {\n    currentUserId\n  }\n',
): (typeof documents)['\n  query CurrentUserId {\n    currentUserId\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation AddTreeNode(\n    $parentId: UUID\n    $slug: String!\n    $documentId: UUID\n    $orderIndex: String\n    $metadata: JSON\n  ) {\n    addTreeNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pDocumentId: $documentId\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        path\n        orderIndex\n        metadata\n        documentId\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation AddTreeNode(\n    $parentId: UUID\n    $slug: String!\n    $documentId: UUID\n    $orderIndex: String\n    $metadata: JSON\n  ) {\n    addTreeNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pDocumentId: $documentId\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        path\n        orderIndex\n        metadata\n        documentId\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation MoveTreeNode(\n    $nodeId: UUID!\n    $newParentId: UUID\n    $newOrderIndex: String\n  ) {\n    moveTreeNode(\n      input: {\n        pNodeId: $nodeId\n        pNewParentId: $newParentId\n        pNewOrderIndex: $newOrderIndex\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        path\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation MoveTreeNode(\n    $nodeId: UUID!\n    $newParentId: UUID\n    $newOrderIndex: String\n  ) {\n    moveTreeNode(\n      input: {\n        pNodeId: $nodeId\n        pNewParentId: $newParentId\n        pNewOrderIndex: $newOrderIndex\n      }\n    ) {\n      result {\n        rowId\n        parentId\n        slug\n        slugPath\n        path\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query FetchSubtree($rootId: UUID) {\n    fetchSubtree(pRootId: $rootId) {\n      nodes {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        metadata\n        documentId\n      }\n    }\n  }\n',
): (typeof documents)['\n  query FetchSubtree($rootId: UUID) {\n    fetchSubtree(pRootId: $rootId) {\n      nodes {\n        rowId\n        parentId\n        slug\n        slugPath\n        orderIndex\n        metadata\n        documentId\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query ResolveTreePath($urlPath: String!) {\n    resolveTreePath(pUrlPath: $urlPath) {\n      rowId\n      slug\n      slugPath\n      documentId\n      metadata\n    }\n  }\n',
): (typeof documents)['\n  query ResolveTreePath($urlPath: String!) {\n    resolveTreePath(pUrlPath: $urlPath) {\n      rowId\n      slug\n      slugPath\n      documentId\n      metadata\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation CreateDoc($data: Base64EncodedBinary!) {\n    createDocument(input: { document: { data: $data } }) {\n      document {\n        rowId\n        status\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation CreateDoc($data: Base64EncodedBinary!) {\n    createDocument(input: { document: { data: $data } }) {\n      document {\n        rowId\n        status\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation PublishDoc($documentId: UUID!) {\n    publishDocument(input: { pDocumentId: $documentId }) {\n      result {\n        rowId\n        status\n        publishedBy\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation PublishDoc($documentId: UUID!) {\n    publishDocument(input: { pDocumentId: $documentId }) {\n      result {\n        rowId\n        status\n        publishedBy\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation UnpublishDoc($documentId: UUID!) {\n    unpublishDocument(input: { pDocumentId: $documentId }) {\n      result {\n        rowId\n        status\n        publishedData\n        publishedAt\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation UnpublishDoc($documentId: UUID!) {\n    unpublishDocument(input: { pDocumentId: $documentId }) {\n      result {\n        rowId\n        status\n        publishedData\n        publishedAt\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation ScheduleDoc($documentId: UUID!, $scheduledAt: Datetime!) {\n    scheduleDocument(\n      input: { pDocumentId: $documentId, pScheduledAt: $scheduledAt }\n    ) {\n      result {\n        rowId\n        scheduledAt\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation ScheduleDoc($documentId: UUID!, $scheduledAt: Datetime!) {\n    scheduleDocument(\n      input: { pDocumentId: $documentId, pScheduledAt: $scheduledAt }\n    ) {\n      result {\n        rowId\n        scheduledAt\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query ResolvePublishedPage($slugPath: String!) {\n    resolvePublishedPage(slugPath: $slugPath) {\n      rowId\n      slug\n      slugPath\n      resolvedDocument\n    }\n  }\n',
): (typeof documents)['\n  query ResolvePublishedPage($slugPath: String!) {\n    resolvePublishedPage(slugPath: $slugPath) {\n      rowId\n      slug\n      slugPath\n      resolvedDocument\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query ResolvePage($slugPath: String!) {\n    resolvePage(slugPath: $slugPath) {\n      rowId\n      slug\n      slugPath\n      resolvedDocument\n    }\n  }\n',
): (typeof documents)['\n  query ResolvePage($slugPath: String!) {\n    resolvePage(slugPath: $slugPath) {\n      rowId\n      slug\n      slugPath\n      resolvedDocument\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n        mutation ResolveCreateDoc($data: Base64EncodedBinary!) {\n          createDocument(input: { document: { data: $data } }) {\n            document {\n              rowId\n            }\n          }\n        }\n      ',
): (typeof documents)['\n        mutation ResolveCreateDoc($data: Base64EncodedBinary!) {\n          createDocument(input: { document: { data: $data } }) {\n            document {\n              rowId\n            }\n          }\n        }\n      ']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n        mutation ResolveAddPage($slug: String!, $documentId: UUID) {\n          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {\n            result {\n              rowId\n            }\n          }\n        }\n      ',
): (typeof documents)['\n        mutation ResolveAddPage($slug: String!, $documentId: UUID) {\n          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {\n            result {\n              rowId\n            }\n          }\n        }\n      ']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n        mutation ResolvePublish($documentId: UUID!) {\n          publishDocument(input: { pDocumentId: $documentId }) {\n            result {\n              status\n            }\n          }\n        }\n      ',
): (typeof documents)['\n        mutation ResolvePublish($documentId: UUID!) {\n          publishDocument(input: { pDocumentId: $documentId }) {\n            result {\n              status\n            }\n          }\n        }\n      ']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n        query AnonymousDocQuery {\n          documents {\n            nodes {\n              rowId\n              status\n            }\n          }\n        }\n      ',
): (typeof documents)['\n        query AnonymousDocQuery {\n          documents {\n            nodes {\n              rowId\n              status\n            }\n          }\n        }\n      ']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n      mutation SymResCreateDoc($data: Base64EncodedBinary!, $rowId: UUID) {\n        createDocument(input: { document: { data: $data, rowId: $rowId } }) {\n          document {\n            rowId\n          }\n        }\n      }\n    ',
): (typeof documents)['\n      mutation SymResCreateDoc($data: Base64EncodedBinary!, $rowId: UUID) {\n        createDocument(input: { document: { data: $data, rowId: $rowId } }) {\n          document {\n            rowId\n          }\n        }\n      }\n    ']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n      mutation SymResPublish($documentId: UUID!) {\n        publishDocument(input: { pDocumentId: $documentId }) {\n          result {\n            status\n          }\n        }\n      }\n    ',
): (typeof documents)['\n      mutation SymResPublish($documentId: UUID!) {\n        publishDocument(input: { pDocumentId: $documentId }) {\n          result {\n            status\n          }\n        }\n      }\n    ']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query SymResPublishedPage($slugPath: String!) {\n    resolvePublishedPage(slugPath: $slugPath) {\n      rowId\n      slug\n      resolvedDocument\n    }\n  }\n',
): (typeof documents)['\n  query SymResPublishedPage($slugPath: String!) {\n    resolvePublishedPage(slugPath: $slugPath) {\n      rowId\n      slug\n      resolvedDocument\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query SymResPublishedSymbol($slugPath: String!) {\n    resolvePublishedSymbol(slugPath: $slugPath) {\n      ... on Symbol {\n        rowId\n        slug\n        resolvedDocument\n      }\n    }\n  }\n',
): (typeof documents)['\n  query SymResPublishedSymbol($slugPath: String!) {\n    resolvePublishedSymbol(slugPath: $slugPath) {\n      ... on Symbol {\n        rowId\n        slug\n        resolvedDocument\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query SymResSymbol($slugPath: String!) {\n    resolveSymbol(slugPath: $slugPath) {\n      ... on Symbol {\n        rowId\n        slug\n        resolvedDocument\n      }\n    }\n  }\n',
): (typeof documents)['\n  query SymResSymbol($slugPath: String!) {\n    resolveSymbol(slugPath: $slugPath) {\n      ... on Symbol {\n        rowId\n        slug\n        resolvedDocument\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n        mutation SymResAddPage($slug: String!, $documentId: UUID) {\n          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {\n            result {\n              rowId\n            }\n          }\n        }\n      ',
): (typeof documents)['\n        mutation SymResAddPage($slug: String!, $documentId: UUID) {\n          addTreeNode(input: { pSlug: $slug, pDocumentId: $documentId }) {\n            result {\n              rowId\n            }\n          }\n        }\n      ']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n        mutation SymResAddSymbol(\n          $parentId: UUID\n          $slug: String!\n          $documentId: UUID\n        ) {\n          addSymbolNode(\n            input: {\n              pParentId: $parentId\n              pSlug: $slug\n              pNodeType: "symbol"\n              pDocumentId: $documentId\n            }\n          ) {\n            result {\n              ... on Symbol {\n                rowId\n                slugPath\n              }\n            }\n          }\n        }\n      ',
): (typeof documents)['\n        mutation SymResAddSymbol(\n          $parentId: UUID\n          $slug: String!\n          $documentId: UUID\n        ) {\n          addSymbolNode(\n            input: {\n              pParentId: $parentId\n              pSlug: $slug\n              pNodeType: "symbol"\n              pDocumentId: $documentId\n            }\n          ) {\n            result {\n              ... on Symbol {\n                rowId\n                slugPath\n              }\n            }\n          }\n        }\n      ']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n        mutation SymResAddFolder($slug: String!) {\n          addSymbolNode(input: { pSlug: $slug, pNodeType: "folder" }) {\n            result {\n              ... on SymbolFolder {\n                rowId\n              }\n            }\n          }\n        }\n      ',
): (typeof documents)['\n        mutation SymResAddFolder($slug: String!) {\n          addSymbolNode(input: { pSlug: $slug, pNodeType: "folder" }) {\n            result {\n              ... on SymbolFolder {\n                rowId\n              }\n            }\n          }\n        }\n      ']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  mutation AddSymbolNode(\n    $parentId: UUID\n    $slug: String!\n    $nodeType: String\n    $documentId: UUID\n    $orderIndex: String\n    $metadata: JSON\n  ) {\n    addSymbolNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pNodeType: $nodeType\n        pDocumentId: $documentId\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n      }\n    ) {\n      result {\n        ... on SymbolFolder {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          metadata\n        }\n        ... on Symbol {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          documentId\n          metadata\n        }\n      }\n    }\n  }\n',
): (typeof documents)['\n  mutation AddSymbolNode(\n    $parentId: UUID\n    $slug: String!\n    $nodeType: String\n    $documentId: UUID\n    $orderIndex: String\n    $metadata: JSON\n  ) {\n    addSymbolNode(\n      input: {\n        pParentId: $parentId\n        pSlug: $slug\n        pNodeType: $nodeType\n        pDocumentId: $documentId\n        pOrderIndex: $orderIndex\n        pMetadata: $metadata\n      }\n    ) {\n      result {\n        ... on SymbolFolder {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          metadata\n        }\n        ... on Symbol {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          documentId\n          metadata\n        }\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query FetchSymbolSubtree($rootId: UUID) {\n    fetchSymbolSubtree(pRootId: $rootId) {\n      nodes {\n        ... on SymbolFolder {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n        }\n        ... on Symbol {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          documentId\n        }\n      }\n    }\n  }\n',
): (typeof documents)['\n  query FetchSymbolSubtree($rootId: UUID) {\n    fetchSymbolSubtree(pRootId: $rootId) {\n      nodes {\n        ... on SymbolFolder {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n        }\n        ... on Symbol {\n          rowId\n          parentId\n          slug\n          slugPath\n          nodeType\n          documentId\n        }\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n  query ResolveSymbolPath($urlPath: String!) {\n    resolveSymbolPath(pUrlPath: $urlPath) {\n      ... on SymbolFolder {\n        rowId\n        slug\n        nodeType\n      }\n      ... on Symbol {\n        rowId\n        slug\n        nodeType\n        documentId\n      }\n    }\n  }\n',
): (typeof documents)['\n  query ResolveSymbolPath($urlPath: String!) {\n    resolveSymbolPath(pUrlPath: $urlPath) {\n      ... on SymbolFolder {\n        rowId\n        slug\n        nodeType\n      }\n      ... on Symbol {\n        rowId\n        slug\n        nodeType\n        documentId\n      }\n    }\n  }\n']
/**
 * The graphql function is used to parse GraphQL queries into a document that can be used by GraphQL clients.
 */
export function graphql(
  source: '\n        mutation CreateSymbolDoc($data: Base64EncodedBinary!) {\n          createDocument(input: { document: { data: $data } }) {\n            document {\n              rowId\n            }\n          }\n        }\n      ',
): (typeof documents)['\n        mutation CreateSymbolDoc($data: Base64EncodedBinary!) {\n          createDocument(input: { document: { data: $data } }) {\n            document {\n              rowId\n            }\n          }\n        }\n      ']

export function graphql(source: string) {
  return (documents as any)[source] ?? {}
}

export type DocumentType<TDocumentNode extends DocumentNode<any, any>> =
  TDocumentNode extends DocumentNode<infer TType, any> ? TType : never
