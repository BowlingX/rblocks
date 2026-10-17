import type { Pool } from 'pg'

import {
  run,
  runOnce,
  type Runner,
  type Task,
  WorkerPreset,
} from 'graphile-worker'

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

async function hasRunnableJobs(pgPool: Pool, names: readonly string[]) {
  const { rows } = await pgPool.query<{ runnable: boolean }>(
    `select exists (
       select 1 from graphile_worker.jobs
       where task_identifier = any($1) and run_at <= now()
         and locked_at is null and attempts < max_attempts
     ) as runnable`,
    [names],
  )
  return rows[0]?.runnable ?? false
}

/**
 * Runs the due jobs of the given tasks until none is left; a failing job is rescheduled for later.
 * One `runOnce` can stop early: its next fetch skips a named queue the previous completion still locks.
 */
export async function drainJobs(
  pgPool: Pool,
  names: readonly (keyof typeof tasks)[],
): Promise<void> {
  if (!(await hasRunnableJobs(pgPool, names))) return
  await runOnce({
    pgPool,
    noHandleSignals: true,
    preset: { extends: [WorkerPreset] },
    taskList: Object.fromEntries(names.map((name) => [name, tasks[name]])),
  })
  await drainJobs(pgPool, names)
}

function lazyTaskList(hocuspocus: Collaboration) {
  return {
    ...tasks,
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
