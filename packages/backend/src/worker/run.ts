import type { Pool } from 'pg'

import {
  run,
  runOnce,
  type Runner,
  type Task,
  WorkerPreset,
} from 'graphile-worker'

import type { Collaboration } from '#hocuspocus/instance.js'

import { config } from '#config.js'
import { traceTask, traceAddJob, workerLogger } from '#observability/worker.js'

/** Defers a task module (and its dependencies) to the first job that needs it. */
function lazyTask<T extends keyof GraphileWorker.Tasks>(
  load: () => Promise<Task<T>>,
): Task<T> {
  let loaded: Promise<Task<T>> | undefined
  return traceTask((payload, helpers) =>
    (loaded ??= load().catch((error: unknown) => {
      loaded = undefined
      throw error
    })).then((task) => task(payload, helpers)),
  )
}

const tasks = {
  applyPublish: lazyTask(() =>
    import('#worker/tasks/apply-publish.js').then((m) => m.applyPublish),
  ),
  classifyAsset: lazyTask(() =>
    import('#worker/tasks/classify-asset.js').then((m) => m.classifyAsset),
  ),
  deleteAssetObjects: lazyTask(() =>
    import('#worker/tasks/delete-asset-objects.js').then(
      (m) => m.deleteAssetObjects,
    ),
  ),
  flipVariantWindow: lazyTask(() =>
    import('#worker/tasks/flip-variant-window.js').then(
      (m) => m.flipVariantWindow,
    ),
  ),
  processAsset: lazyTask(() =>
    import('#worker/tasks/process-asset.js').then((m) => m.processAsset),
  ),
  pruneAuditLog: lazyTask(() =>
    import('#worker/tasks/prune-audit-log.js').then((m) => m.pruneAuditLog),
  ),
  prunePublishHistory: lazyTask(() =>
    import('#worker/tasks/prune-publish-history.js').then(
      (m) => m.prunePublishHistory,
    ),
  ),
  pruneCacheChanges: lazyTask(() =>
    import('#worker/tasks/prune-cache-changes.js').then(
      (m) => m.pruneCacheChanges,
    ),
  ),
  purgeAssetVersions: lazyTask(() =>
    import('#worker/tasks/purge-asset-versions.js').then(
      (m) => m.purgeAssetVersions,
    ),
  ),
  purgeDeletedAssets: lazyTask(() =>
    import('#worker/tasks/purge-deleted-assets.js').then(
      (m) => m.purgeDeletedAssets,
    ),
  ),
  purgeDeletedCollectionItems: lazyTask(() =>
    import('#worker/tasks/purge-deleted-collection-items.js').then(
      (m) => m.purgeDeletedCollectionItems,
    ),
  ),
  purgeDeletedContent: lazyTask(() =>
    import('#worker/tasks/purge-deleted-content.js').then(
      (m) => m.purgeDeletedContent,
    ),
  ),
  purgeExpiredClientAssertions: lazyTask(() =>
    import('#worker/tasks/purge-expired-client-assertions.js').then(
      (m) => m.purgeExpiredClientAssertions,
    ),
  ),
  purgeExpiredOauthTokens: lazyTask(() =>
    import('#worker/tasks/purge-expired-oauth-tokens.js').then(
      (m) => m.purgeExpiredOauthTokens,
    ),
  ),
  purgeExpiredSessions: lazyTask(() =>
    import('#worker/tasks/purge-expired-sessions.js').then(
      (m) => m.purgeExpiredSessions,
    ),
  ),
  purgeExpiredVerifications: lazyTask(() =>
    import('#worker/tasks/purge-expired-verifications.js').then(
      (m) => m.purgeExpiredVerifications,
    ),
  ),
  purgeStaleOauthClients: lazyTask(() =>
    import('#worker/tasks/purge-stale-oauth-clients.js').then(
      (m) => m.purgeStaleOauthClients,
    ),
  ),
  reapAssetUploads: lazyTask(() =>
    import('#worker/tasks/reap-asset-uploads.js').then(
      (m) => m.reapAssetUploads,
    ),
  ),
  reconcileVariantWindows: lazyTask(() =>
    import('#worker/tasks/reconcile-variant-windows.js').then(
      (m) => m.reconcileVariantWindows,
    ),
  ),
  reapStuckPublishes: lazyTask(() =>
    import('#worker/tasks/reap-stuck-publishes.js').then(
      (m) => m.reapStuckPublishes,
    ),
  ),
  reindexSearch: lazyTask(() =>
    import('#worker/tasks/reindex-search.js').then((m) => m.reindexSearch),
  ),
  sendEmail: lazyTask(() =>
    import('#worker/tasks/send-email.js').then((m) => m.sendEmail),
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
    logger: workerLogger,
    preset: { extends: [WorkerPreset] },
    taskList: Object.fromEntries(names.map((name) => [name, tasks[name]])),
  })
  await drainJobs(pgPool, names)
}

function lazyTaskList(hocuspocus: Collaboration) {
  return {
    ...tasks,
    forceReloadRoom: lazyTask(() =>
      import('#worker/tasks/force-reload-room.js').then((m) =>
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
    logger: workerLogger,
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
      '0 3 * * * pruneAuditLog',
      '20 * * * * pruneCacheChanges',
      '15 3 * * * prunePublishHistory ?queue=publish',
      '*/15 * * * * reapAssetUploads',
      '30 3 * * * purgeDeletedAssets',
      '35 3 * * * purgeAssetVersions',
      '45 3 * * * purgeDeletedCollectionItems',
      '50 3 * * * purgeDeletedContent',
      '0 4 * * * purgeStaleOauthClients',
      '15 4 * * * purgeExpiredClientAssertions',
      '30 4 * * * purgeExpiredOauthTokens',
      '45 4 * * * purgeExpiredVerifications',
      '0 5 * * * purgeExpiredSessions',
    ].join('\n'),
  })
  await traceAddJob(runner.addJob)(
    'reconcileVariantWindows',
    {},
    {
      jobKey: 'reconcile-variant-windows',
    },
  )

  return runner
}
