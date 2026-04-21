interface PublishDocumentPayload {
  publishHistoryId: string
  documentId: string
}

declare namespace GraphileWorker {
  interface Tasks {
    publishDocument: PublishDocumentPayload
  }
}
