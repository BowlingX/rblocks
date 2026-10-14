import { run, type Runner, type Task, WorkerPreset } from 'graphile-worker'

import type { Collaboration } from '../hocuspocus/instance.js'

import { config } from '../config.js'

/** Defers a task module (and its dependencies) to the first job that needs it. */
function lazyTask<T extends keyof GraphileWorker.Tasks>(
  load: () => Promise<Task<T>>,
): Task<T> {
  let loaded: Promise<Task<T>> | undefined
  return (payload, helpers) =>
    (loaded ??= load().catch((error: unknown) => {
      loaded = undefined
      throw error
    })).then((task) => task(payload, helpers))
}

const tasks = {
  applyPublish: lazyTask(() =>
    import('./tasks/apply-publish.js').then((m) => m.applyPublish),
  ),
  classifyAsset: lazyTask(() =>
    import('./tasks/classify-asset.js').then((m) => m.classifyAsset),
  ),
  deleteAssetObjects: lazyTask(() =>
    import('./tasks/delete-asset-objects.js').then((m) => m.deleteAssetObjects),
  ),
  flipVariantWindow: lazyTask(() =>
    import('./tasks/flip-variant-window.js').then((m) => m.flipVariantWindow),
  ),
  processAsset: lazyTask(() =>
    import('./tasks/process-asset.js').then((m) => m.processAsset),
  ),
  pruneAuditLog: lazyTask(() =>
    import('./tasks/prune-audit-log.js').then((m) => m.pruneAuditLog),
  ),
  pruneDocumentPublishHistory: lazyTask(() =>
    import('./tasks/prune-document-publish-history.js').then(
      (m) => m.pruneDocumentPublishHistory,
    ),
  ),
  purgeDeletedAssets: lazyTask(() =>
    import('./tasks/purge-deleted-assets.js').then((m) => m.purgeDeletedAssets),
  ),
  purgeDeletedCollectionItems: lazyTask(() =>
    import('./tasks/purge-deleted-collection-items.js').then(
      (m) => m.purgeDeletedCollectionItems,
    ),
  ),
  purgeExpiredClientAssertions: lazyTask(() =>
    import('./tasks/purge-expired-client-assertions.js').then(
      (m) => m.purgeExpiredClientAssertions,
    ),
  ),
  purgeExpiredOauthTokens: lazyTask(() =>
    import('./tasks/purge-expired-oauth-tokens.js').then(
      (m) => m.purgeExpiredOauthTokens,
    ),
  ),
  purgeExpiredSessions: lazyTask(() =>
    import('./tasks/purge-expired-sessions.js').then(
      (m) => m.purgeExpiredSessions,
    ),
  ),
  purgeExpiredVerifications: lazyTask(() =>
    import('./tasks/purge-expired-verifications.js').then(
      (m) => m.purgeExpiredVerifications,
    ),
  ),
  purgeStaleOauthClients: lazyTask(() =>
    import('./tasks/purge-stale-oauth-clients.js').then(
      (m) => m.purgeStaleOauthClients,
    ),
  ),
  reapAssetUploads: lazyTask(() =>
    import('./tasks/reap-asset-uploads.js').then((m) => m.reapAssetUploads),
  ),
  reconcileVariantWindows: lazyTask(() =>
    import('./tasks/reconcile-variant-windows.js').then(
      (m) => m.reconcileVariantWindows,
    ),
  ),
  reapStuckPublishes: lazyTask(() =>
    import('./tasks/reap-stuck-publishes.js').then((m) => m.reapStuckPublishes),
  ),
  reindexSearch: lazyTask(() =>
    import('./tasks/reindex-search.js').then((m) => m.reindexSearch),
  ),
  sendEmail: lazyTask(() =>
    import('./tasks/send-email.js').then((m) => m.sendEmail),
  ),
}

function lazyTaskList(hocuspocus: Collaboration) {
  return {
    ...tasks,
    cleanupSymbolReferences: lazyTask(() =>
      import('./tasks/cleanup-symbol-references.js').then((m) =>
        m.createCleanupSymbolReferences(hocuspocus),
      ),
    ),
    forceReloadRoom: lazyTask(() =>
      import('./tasks/force-reload-room.js').then((m) =>
        m.createForceReloadRoom(hocuspocus),
      ),
    ),
  }
}

export async function startWorker(
  connectionString: string,
  hocuspocus: Collaboration,
): Promise<Runner> {
  const runner = await run({
    noHandleSignals: true,
    preset: {
      extends: [WorkerPreset],
      worker: {
        connectionString,
        maxPoolSize: config.WORKER_MAX_POOL_SIZE,
        concurrentJobs: 2,
        localQueue: { size: 3 },
        completeJobBatchDelay: 250,
        failJobBatchDelay: 250,
      },
    },
    taskList: lazyTaskList(hocuspocus),
    crontab: [
      '*/5 * * * * reapStuckPublishes',
      '7 * * * * reconcileVariantWindows',
      '0 3 * * * pruneDocumentPublishHistory',
      '15 3 * * * pruneAuditLog',
      '*/15 * * * * reapAssetUploads',
      '30 3 * * * purgeDeletedAssets',
      '45 3 * * * purgeDeletedCollectionItems',
      '0 4 * * * purgeStaleOauthClients',
      '15 4 * * * purgeExpiredClientAssertions',
      '30 4 * * * purgeExpiredOauthTokens',
      '45 4 * * * purgeExpiredVerifications',
      '0 5 * * * purgeExpiredSessions',
    ].join('\n'),
  })
  await runner.addJob(
    'reconcileVariantWindows',
    {},
    {
      jobKey: 'reconcile-variant-windows',
    },
  )

  return runner
}
