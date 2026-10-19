import { graphql } from '#gql/gql.js'

export const FindDocumentsQuery = graphql(`
  query McpFindDocuments($query: String!, $type: [String], $limit: Int) {
    findDocuments(pQuery: $query, pType: $type, pLimit: $limit) {
      nodes {
        rowId
        name
        createdAt
        updatedAt
        createdBy
        updatedBy
        ... on PageNode {
          slugPath
          type
          documentId
        }
      }
    }
  }
`)

export const FindSymbolsQuery = graphql(`
  query McpFindSymbols($query: String!, $limit: Int) {
    findSymbols(pQuery: $query, pLimit: $limit) {
      nodes {
        rowId
        name
        createdAt
        updatedAt
        createdBy
        updatedBy
        slugPath
        ... on Symbol {
          documentId
        }
      }
    }
  }
`)

export const FindTemplatesQuery = graphql(`
  query McpFindTemplates($query: String!, $limit: Int) {
    findTemplates(pQuery: $query, pLimit: $limit) {
      nodes {
        rowId
        name
        createdAt
        updatedAt
        createdBy
        updatedBy
        slugPath
        ... on Template {
          documentId
        }
      }
    }
  }
`)

/** Rides along on the resolve query rather than costing a second round trip. */
export const VariantRowFragment = graphql(`
  fragment McpVariantRow on DocumentVariant {
    rowId
    displayName
    orderIndex
    startAt
    endAt
    status
  }
`)

export const ResolvePageQuery = graphql(`
  query McpResolvePage($rowId: UUID!) {
    documentTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        rowId
        name
        createdAt
        updatedAt
        createdBy
        updatedBy
        ... on PageNode {
          slugPath
          type
          documentId
          defaultVariant {
            rowId
          }
          document {
            documentVariants(
              orderBy: [ORDER_INDEX_ASC, PRIMARY_KEY_ASC]
              first: 100
            ) {
              nodes {
                ...McpVariantRow
              }
            }
          }
        }
      }
    }
  }
`)

/** Only what a `$link` stores, for every row in one round trip. */
export const ResolveLinkTargetsQuery = graphql(`
  query McpResolveLinkTargets($ids: [UUID]!) {
    documentLinkTargets(pIds: $ids, first: 100) {
      nodes {
        rowId
        ... on PageNode {
          documentId
          slugPath
          type
        }
      }
    }
  }
`)

export const ResolveCollectionItemsQuery = graphql(`
  query McpResolveCollectionItems($queries: [CollectionItemsRead!]!) {
    collectionItemsBatch(queries: $queries) {
      items {
        rowId
      }
    }
  }
`)

export const DraftDocumentQuery = graphql(`
  query McpDraftDocument($rowId: UUID!, $variantId: UUID!) {
    documentTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        ... on PageNode {
          resolvedDocument(
            context: { variants: [$variantId] }
            published: false
          )
          inlinedSymbolIds(
            context: { variants: [$variantId] }
            published: false
          )
        }
      }
    }
  }
`)

/** A symbol resolves its own nested references, so it assembles like a page. */
export const DraftSymbolQuery = graphql(`
  query McpDraftSymbol($rowId: UUID!, $variantId: UUID!) {
    symbolTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        ... on Symbol {
          resolvedDocument(
            context: { variants: [$variantId] }
            published: false
          )
          inlinedSymbolIds(
            context: { variants: [$variantId] }
            published: false
          )
        }
      }
    }
  }
`)

export const RenderSnapshotQuery = graphql(`
  query McpRenderSnapshot(
    $documentId: UUID!
    $context: DocumentVariantContextInput
    $published: Boolean
    $publishedSymbols: Boolean
  ) {
    document(rowId: $documentId) {
      rowId
      deletedAt
      resolvedDocument(
        context: $context
        published: $published
        publishedSymbols: $publishedSymbols
      )
    }
  }
`)

// Both asset queries project their rows through assetResult, so the selection is
// shared: a field added to one and not the other would surface as a projection type error.
export const AssetTreeHeadFragment = graphql(`
  fragment McpAssetTreeHead on AssetTree {
    rowId
    name
    slugPath
    parentId
    createdAt
    updatedAt
    createdBy
    updatedBy
  }
`)

export const AssetTreeRowFragment = graphql(`
  fragment McpAssetTreeRow on AssetTree {
    __typename
    ...McpAssetTreeHead
    ... on AssetNode {
      asset {
        __typename
        rowId
        category
        state
        contentType
        originalFilename
        altText
        caption
        watermark
        watermarkPosition
        tags
        customMetadata
        ... on ImageAsset {
          width
          height
          thumbhash
        }
        ... on VideoAsset {
          width
          height
          durationSeconds
        }
      }
    }
  }
`)

export const SearchAssetsQuery = graphql(`
  query McpSearchAssets(
    $search: String
    $category: [AssetCategory]
    $first: Int
    $after: Cursor
  ) {
    assetSearchNodes(
      pSearch: $search
      pCategory: $category
      first: $first
      after: $after
    ) {
      nodes {
        ...McpAssetTreeRow
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)

export const BrowseAssetsQuery = graphql(`
  query McpBrowseAssets(
    $folder: UUID
    $category: [AssetCategory]
    $first: Int
    $after: Cursor
    $withFolders: Boolean!
  ) {
    assetFolderSubtree(pRootId: $folder, first: 200)
      @include(if: $withFolders) {
      nodes {
        ...McpAssetTreeHead
      }
      pageInfo {
        hasNextPage
      }
    }
    assetSubtreeNodes(
      pRootId: $folder
      pCategory: $category
      first: $first
      after: $after
    ) {
      nodes {
        ...McpAssetTreeRow
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)

export const CreatePageMutation = graphql(`
  mutation McpCreatePage(
    $documentId: UUID!
    $slug: String!
    $name: String!
    $orderIndex: String!
    $parentId: UUID
    $data: Base64EncodedBinary
    $type: String
    $templateId: UUID
  ) {
    createPageWithDocument(
      input: {
        pDocumentId: $documentId
        pSlug: $slug
        pName: $name
        pOrderIndex: $orderIndex
        pParentId: $parentId
        pData: $data
        pType: $type
        pTemplateId: $templateId
      }
    ) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const CreateSymbolMutation = graphql(`
  mutation McpCreateSymbol(
    $symbolId: UUID!
    $data: Base64EncodedBinary!
    $name: String!
    $slug: String!
    $parentId: UUID
    $orderIndex: String!
  ) {
    createSymbolWithDocument(
      input: {
        pSymbolId: $symbolId
        pData: $data
        pName: $name
        pSlug: $slug
        pParentId: $parentId
        pOrderIndex: $orderIndex
      }
    ) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const CreateTemplateMutation = graphql(`
  mutation McpCreateTemplate(
    $documentId: UUID!
    $data: Base64EncodedBinary!
    $slug: String!
    $name: String!
    $orderIndex: String!
    $parentId: UUID
  ) {
    createTemplateWithDocument(
      input: {
        pDocumentId: $documentId
        pData: $data
        pSlug: $slug
        pName: $name
        pOrderIndex: $orderIndex
        pParentId: $parentId
      }
    ) {
      result {
        rowId
        slug
        slugPath
      }
    }
  }
`)

export const GrantableScopesQuery = graphql(`
  query McpGrantableScopes {
    currentGrantableScopes
  }
`)

export const AgentIdentityQuery = graphql(`
  query McpAgentIdentity {
    currentUserName
    currentActorKind
    currentClientId
    currentClient {
      name
    }
  }
`)

export const VariantStampQuery = graphql(`
  query McpVariantStamp($variantId: UUID!) {
    documentVariant(rowId: $variantId) {
      rowId
      updatedAt
      status
    }
  }
`)

export const ResolveSymbolQuery = graphql(`
  query McpResolveSymbol($rowId: UUID!) {
    symbolTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        rowId
        name
        createdAt
        updatedAt
        createdBy
        updatedBy
        ... on Symbol {
          slugPath
          documentId
          defaultVariant {
            rowId
          }
          document {
            documentVariants(
              orderBy: [ORDER_INDEX_ASC, PRIMARY_KEY_ASC]
              first: 100
            ) {
              nodes {
                ...McpVariantRow
              }
            }
          }
        }
      }
    }
  }
`)

export const ResolveTemplateQuery = graphql(`
  query McpResolveTemplate($rowId: UUID!) {
    templateTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        rowId
        name
        createdAt
        updatedAt
        createdBy
        updatedBy
        ... on Template {
          slugPath
          documentId
          defaultVariant {
            rowId
          }
          document {
            documentVariants(
              orderBy: [ORDER_INDEX_ASC, PRIMARY_KEY_ASC]
              first: 100
            ) {
              nodes {
                ...McpVariantRow
              }
            }
          }
        }
      }
    }
  }
`)

export const SymbolDocumentQuery = graphql(`
  query McpSymbolDocument($rowId: UUID!) {
    symbolTrees(condition: { rowId: $rowId }, first: 1) {
      nodes {
        rowId
        name
        ... on Symbol {
          documentId
        }
      }
    }
  }
`)

export const AssetPreviewsQuery = graphql(`
  query McpAssetPreviews($ids: [UUID!]!) {
    assetPreviews(ids: $ids) {
      rowId
      category
      state
    }
  }
`)

/** The asset a library entry holds, so a rename cannot reach an entry of another asset or a folder. */
export const AssetEntryQuery = graphql(`
  query McpAssetEntry($nodeId: UUID!) {
    assetTrees(condition: { rowId: $nodeId }, first: 1) {
      nodes {
        __typename
        ... on AssetNode {
          assetId
        }
      }
    }
  }
`)

/** `updateAssetMetadata` replaces every field, so a patch has to read first. */
export const AssetMetadataQuery = graphql(`
  query McpAssetMetadata($assetId: UUID!) {
    assets(condition: { rowId: $assetId }, first: 1) {
      nodes {
        rowId
        state
        altText
        caption
        watermark
        watermarkPosition
        tags
        customMetadata
        revision
      }
    }
  }
`)

export const UpdateAssetMetadataMutation = graphql(`
  mutation McpUpdateAssetMetadata(
    $assetId: UUID!
    $altText: String
    $tags: [String]
    $customMetadata: JSON
    $caption: String
    $watermark: Boolean
    $watermarkPosition: AssetAnchor
    $revision: Int
  ) {
    updateAssetMetadata(
      input: {
        pAssetId: $assetId
        pRevision: $revision
        pAltText: $altText
        pTags: $tags
        pCustomMetadata: $customMetadata
        pCaption: $caption
        pWatermark: $watermark
        pWatermarkPosition: $watermarkPosition
      }
    ) {
      result {
        rowId
        altText
        caption
        watermark
        watermarkPosition
        tags
        customMetadata
      }
    }
  }
`)

/** The highest order key, which the ascending page above cannot report. */
export const HighestVariantOrderQuery = graphql(`
  query McpHighestVariantOrder($documentId: UUID!) {
    documentVariants(
      condition: { documentId: $documentId }
      orderBy: [ORDER_INDEX_DESC]
      first: 1
    ) {
      nodes {
        orderIndex
      }
    }
  }
`)

export const CreateDocumentVariantMutation = graphql(`
  mutation McpCreateDocumentVariant(
    $documentId: UUID!
    $variantId: UUID!
    $displayName: String!
    $orderIndex: String!
    $startAt: Datetime
    $endAt: Datetime
  ) {
    createDocumentVariant(
      input: {
        pDocumentId: $documentId
        pVariantId: $variantId
        pDisplayName: $displayName
        pOrderIndex: $orderIndex
        pStartAt: $startAt
        pEndAt: $endAt
      }
    ) {
      result {
        rowId
        displayName
        orderIndex
        startAt
        endAt
        status
      }
    }
  }
`)

export const VariantSettingsQuery = graphql(`
  query McpVariantSettings($variantId: UUID!) {
    documentVariant(rowId: $variantId) {
      ...McpVariantRow
    }
  }
`)

export const UpdateDocumentVariantSettingsMutation = graphql(`
  mutation McpUpdateDocumentVariantSettings(
    $variantId: UUID!
    $displayName: String
    $startAt: Datetime
    $endAt: Datetime
    $clearStart: Boolean
    $clearEnd: Boolean
  ) {
    updateDocumentVariantSettings(
      input: {
        pVariantId: $variantId
        pDisplayName: $displayName
        pStartAt: $startAt
        pEndAt: $endAt
        pClearStart: $clearStart
        pClearEnd: $clearEnd
      }
    ) {
      result {
        ...McpVariantRow
      }
    }
  }
`)

// Sibling keys for a fresh fractional index; the `a0` server default collides.
export const TreeChildOrdersQuery = graphql(`
  query McpTreeChildOrders($parentId: UUID) {
    children: documentTrees(
      condition: { parentId: $parentId }
      orderBy: [ORDER_INDEX_DESC]
      first: 1
    ) {
      nodes {
        orderIndex
      }
    }
  }
`)

export const SymbolChildOrdersQuery = graphql(`
  query McpSymbolChildOrders($parentId: UUID) {
    children: symbolTrees(
      condition: { parentId: $parentId }
      orderBy: [ORDER_INDEX_DESC]
      first: 1
    ) {
      nodes {
        orderIndex
      }
    }
  }
`)

export const TemplateChildOrdersQuery = graphql(`
  query McpTemplateChildOrders($parentId: UUID) {
    children: templateTrees(
      condition: { parentId: $parentId }
      orderBy: [ORDER_INDEX_DESC]
      first: 1
    ) {
      nodes {
        orderIndex
      }
    }
  }
`)

export const ManagedUserSummaryFragment = graphql(`
  fragment ManagedUserSummary on ManagedUser {
    rowId
    name
    email
    role
    status
    createdAt
    lastSeenAt
  }
`)

export const ListUsersQuery = graphql(`
  query McpListUsers(
    $query: String
    $role: UserRole
    $status: ManagedUserStatus
    $first: Int
    $after: Cursor
  ) {
    searchManagedUsers(
      pQuery: $query
      pRole: $role
      pStatus: $status
      pSort: created_at
      pDesc: true
      first: $first
      after: $after
    ) {
      nodes {
        ...ManagedUserSummary
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)

export const InviteUserMutation = graphql(`
  mutation McpInviteUser($input: InvitationInput!) {
    inviteUser(input: $input) {
      user {
        ...ManagedUserSummary
      }
    }
  }
`)

export const SetUserRoleMutation = graphql(`
  mutation McpSetUserRole($userId: String!, $role: UserRole!) {
    setUserRole(input: { pUserId: $userId, pRole: $role }) {
      result {
        ...ManagedUserSummary
      }
    }
  }
`)

export const AuditEventSummaryFragment = graphql(`
  fragment AuditEventSummary on AuditEvent {
    __typename
    rowId
    occurredAt
    targetKind
    action
    auditAction
    targetId
    name
    auditId
    summary
    actor {
      rowId
      name
      kind
    }
    viaClientId
    viaClient {
      name
    }
    ... on AuditPageEvent {
      documentId
      nodeId
      slugPath
      nodeType
      variantId
      publishId
    }
    ... on AuditSymbolEvent {
      documentId
      nodeId
      slugPath
      nodeType
      variantId
      publishId
    }
    ... on AuditCollectionItemEvent {
      publishId
    }
    ... on AuditVariantEvent {
      documentId
      variantId
    }
    ... on AuditTemplateEvent {
      documentId
      nodeId
      slugPath
      nodeType
    }
    ... on AuditAssetEvent {
      assetId
      nodeId
      slugPath
      nodeType
    }
    ... on AuditPublishEvent {
      publishId
    }
    ... on AuditUserEvent {
      targetUserId
    }
    ... on AuditOauthClientEvent {
      targetClientId
      targetUserId
    }
    ... on AuditIdentityProviderEvent {
      targetProviderId
    }
  }
`)

export const ListAuditLogQuery = graphql(`
  query McpListAuditLog(
    $actorUserId: String
    $targetKind: AuditTargetKind
    $action: AuditEventAction
    $targetId: String
    $documentId: UUID
    $publishId: UUID
    $from: Datetime
    $to: Datetime
    $first: Int
    $after: Cursor
  ) {
    auditEvents(
      pActorUserId: $actorUserId
      pTargetKind: $targetKind
      pAction: $action
      pTargetId: $targetId
      pDocumentId: $documentId
      pPublishId: $publishId
      pFrom: $from
      pTo: $to
      first: $first
      after: $after
    ) {
      nodes {
        ...AuditEventSummary
      }
      pageInfo {
        hasNextPage
        endCursor
      }
    }
    auditEventsCount(
      pActorUserId: $actorUserId
      pTargetKind: $targetKind
      pAction: $action
      pTargetId: $targetId
      pDocumentId: $documentId
      pPublishId: $publishId
      pFrom: $from
      pTo: $to
    )
  }
`)

export const UsageLocationFragment = graphql(`
  fragment McpUsageLocation on Document {
    location {
      tree
      nodeRowId
      name
      slugPath
    }
  }
`)

export const NodeUsagesQuery = graphql(`
  query McpNodeUsages($nodeId: UUID!, $first: Int!, $after: Cursor) {
    treeNodeUsages(
      pNodeId: $nodeId
      pDanglingOnly: false
      first: $first
      after: $after
    ) {
      nodes {
        kind
        inDraft
        inPublished
        variant {
          rowId
          displayName
          status
          document {
            ...McpUsageLocation
          }
        }
        sourceItem {
          rowId
          collection {
            name
          }
        }
        ... on AssetReference {
          assetId
          asset {
            originalFilename
          }
        }
        ... on SymbolReference {
          document {
            ...McpUsageLocation
          }
        }
        ... on DocumentLinkReference {
          document {
            ...McpUsageLocation
          }
        }
      }
      pageInfo {
        hasNextPage
        endCursor
      }
      totalCount
    }
  }
`)
