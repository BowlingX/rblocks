interface ApplyPublishPayload {
  publishId: string
}

interface PruneDocumentPublishHistoryPayload {}
interface ReapStuckPublishesPayload {}

declare namespace GraphileWorker {
  interface Tasks {
    applyPublish: ApplyPublishPayload
    pruneDocumentPublishHistory: PruneDocumentPublishHistoryPayload
    reapStuckPublishes: ReapStuckPublishesPayload
    sendEmail: import('../../emails/registry.js').SendEmailPayload
  }
}
