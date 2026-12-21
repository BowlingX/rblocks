interface ApplyPublishPayload {
  publishId: string
}

interface FlipVariantWindowPayload {
  variantId: string
}

interface ReconcileVariantWindowsPayload {}
interface PrunePublishHistoryPayload {}
interface ReapStuckPublishesPayload {}

interface ForceReloadRoomPayload {
  variantId: string
  documentId: string
  historyId: string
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
interface PurgeAssetVersionsPayload {}
interface PurgeDeletedCollectionItemsPayload {}
interface PurgeDeletedContentPayload {}
interface PurgeStaleOauthClientsPayload {}
interface PurgeExpiredClientAssertionsPayload {}
interface PurgeExpiredSessionsPayload {}
interface PurgeExpiredVerificationsPayload {}
interface PurgeExpiredOauthTokensPayload {}
interface PruneAuditLogPayload {}
interface PruneCacheChangesPayload {}

interface ReindexSearchPayload {
  /** Reindexes this collection's items; without it, documents. */
  collectionId?: string
  /** For documents: only search vectors or only meta value rows; both when omitted. */
  part?: 'search' | 'meta'
}

declare namespace GraphileWorker {
  interface Tasks {
    applyPublish: ApplyPublishPayload
    prunePublishHistory: PrunePublishHistoryPayload
    reapStuckPublishes: ReapStuckPublishesPayload
    flipVariantWindow: FlipVariantWindowPayload
    reconcileVariantWindows: ReconcileVariantWindowsPayload
    forceReloadRoom: ForceReloadRoomPayload
    sendEmail: import('#emails/registry.js').SendEmailPayload
    processAsset: ProcessAssetPayload
    classifyAsset: ClassifyAssetPayload
    deleteAssetObjects: DeleteAssetObjectsPayload
    reapAssetUploads: ReapAssetUploadsPayload
    purgeDeletedAssets: PurgeDeletedAssetsPayload
    purgeAssetVersions: PurgeAssetVersionsPayload
    purgeDeletedCollectionItems: PurgeDeletedCollectionItemsPayload
    purgeDeletedContent: PurgeDeletedContentPayload
    purgeStaleOauthClients: PurgeStaleOauthClientsPayload
    purgeExpiredClientAssertions: PurgeExpiredClientAssertionsPayload
    purgeExpiredSessions: PurgeExpiredSessionsPayload
    purgeExpiredVerifications: PurgeExpiredVerificationsPayload
    purgeExpiredOauthTokens: PurgeExpiredOauthTokensPayload
    pruneAuditLog: PruneAuditLogPayload
    pruneCacheChanges: PruneCacheChangesPayload
    reindexSearch: ReindexSearchPayload
  }
}
