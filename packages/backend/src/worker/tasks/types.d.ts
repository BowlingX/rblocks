interface ApplyPublishPayload {
  publishId: string
}

interface PruneDocumentPublishHistoryPayload {}
interface ReapStuckPublishesPayload {}

interface ForceReloadRoomPayload {
  variantId: string
  documentId: string
  historyId: string
  actor: import('../../hocuspocus/context.js').CollabActor
}

interface CleanupSymbolReferencesPayload {
  symbolId: string
  actor: import('../../hocuspocus/context.js').CollabActor
}

declare namespace GraphileWorker {
  interface Tasks {
    applyPublish: ApplyPublishPayload
    pruneDocumentPublishHistory: PruneDocumentPublishHistoryPayload
    reapStuckPublishes: ReapStuckPublishesPayload
    forceReloadRoom: ForceReloadRoomPayload
    cleanupSymbolReferences: CleanupSymbolReferencesPayload
    sendEmail: import('../../emails/registry.js').SendEmailPayload
  }
}
