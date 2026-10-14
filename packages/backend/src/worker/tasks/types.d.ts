interface ApplyPublishPayload {
  publishId: string
}

interface FlipVariantWindowPayload {
  variantId: string
}

interface ReconcileVariantWindowsPayload {}
interface PruneDocumentPublishHistoryPayload {}
interface ReapStuckPublishesPayload {}

interface ForceReloadRoomPayload {
  variantId: string
  documentId: string
  historyId: string
  actor: import('#hocuspocus/context.js').CollabActor
}

interface CleanupSymbolReferencesPayload {
  symbolId: string
  actor: import('#hocuspocus/context.js').CollabActor
}

interface ProcessAssetPayload {
  assetId: string
}

interface ClassifyAssetPayload {
  assetId: string
}

interface DeleteAssetObjectsPayload {
  keys: string[]
}

interface ReapAssetUploadsPayload {}
interface PurgeDeletedAssetsPayload {}
interface PurgeDeletedCollectionItemsPayload {}
interface PurgeStaleOauthClientsPayload {}
interface PurgeExpiredClientAssertionsPayload {}
interface PurgeExpiredSessionsPayload {}
interface PurgeExpiredVerificationsPayload {}
interface PurgeExpiredOauthTokensPayload {}
interface PruneAuditLogPayload {}

interface ReindexSearchPayload {
  /** Reindexes this collection's items; without it, documents. */
  collectionId?: string
  /** For documents: only search vectors or only meta value rows; both when omitted. */
  part?: 'search' | 'meta'
}

declare namespace GraphileWorker {
  interface Tasks {
    applyPublish: ApplyPublishPayload
    pruneDocumentPublishHistory: PruneDocumentPublishHistoryPayload
    reapStuckPublishes: ReapStuckPublishesPayload
    flipVariantWindow: FlipVariantWindowPayload
    reconcileVariantWindows: ReconcileVariantWindowsPayload
    forceReloadRoom: ForceReloadRoomPayload
    cleanupSymbolReferences: CleanupSymbolReferencesPayload
    sendEmail: import('#emails/registry.js').SendEmailPayload
    processAsset: ProcessAssetPayload
    classifyAsset: ClassifyAssetPayload
    deleteAssetObjects: DeleteAssetObjectsPayload
    reapAssetUploads: ReapAssetUploadsPayload
    purgeDeletedAssets: PurgeDeletedAssetsPayload
    purgeDeletedCollectionItems: PurgeDeletedCollectionItemsPayload
    purgeStaleOauthClients: PurgeStaleOauthClientsPayload
    purgeExpiredClientAssertions: PurgeExpiredClientAssertionsPayload
    purgeExpiredSessions: PurgeExpiredSessionsPayload
    purgeExpiredVerifications: PurgeExpiredVerificationsPayload
    purgeExpiredOauthTokens: PurgeExpiredOauthTokensPayload
    pruneAuditLog: PruneAuditLogPayload
    reindexSearch: ReindexSearchPayload
  }
}
