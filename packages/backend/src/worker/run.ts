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
  name: T,
  load: () => Promise<Task<T>>,
): Task<T> {
  let loaded: Promise<Task<T>> | undefined
  return traceTask(name, (payload, helpers) =>
    (loaded ??= load().catch((error: unknown) => {
      loaded = undefined
      throw error
    })).then((task) => task(payload, helpers)),
  )
}

const tasks = {
  applyPublish: lazyTask('applyPublish', () =>
    import('#worker/tasks/apply-publish.js').then((m) => m.applyPublish),
  ),
  classifyAsset: lazyTask('classifyAsset', () =>
    import('#worker/tasks/classify-asset.js').then((m) => m.classifyAsset),
  ),
  deleteAssetObjects: lazyTask('deleteAssetObjects', () =>
    import('#worker/tasks/delete-asset-objects.js').then(
      (m) => m.deleteAssetObjects,
    ),
  ),
  flipVariantWindow: lazyTask('flipVariantWindow', () =>
    import('#worker/tasks/flip-variant-window.js').then(
      (m) => m.flipVariantWindow,
    ),
  ),
  processAsset: lazyTask('processAsset', () =>
    import('#worker/tasks/process-asset.js').then((m) => m.processAsset),
  ),
  pruneAuditLog: lazyTask('pruneAuditLog', () =>
    import('#worker/tasks/prune-audit-log.js').then((m) => m.pruneAuditLog),
  ),
  prunePublishHistory: lazyTask('prunePublishHistory', () =>
    import('#worker/tasks/prune-publish-history.js').then(
      (m) => m.prunePublishHistory,
    ),
  ),
  purgeDeletedAssets: lazyTask('purgeDeletedAssets', () =>
    import('#worker/tasks/purge-deleted-assets.js').then(
      (m) => m.purgeDeletedAssets,
    ),
  ),
  purgeDeletedCollectionItems: lazyTask('purgeDeletedCollectionItems', () =>
    import('#worker/tasks/purge-deleted-collection-items.js').then(
      (m) => m.purgeDeletedCollectionItems,
    ),
  ),
  purgeExpiredClientAssertions: lazyTask('purgeExpiredClientAssertions', () =>
    import('#worker/tasks/purge-expired-client-assertions.js').then(
      (m) => m.purgeExpiredClientAssertions,
    ),
  ),
  purgeExpiredOauthTokens: lazyTask('purgeExpiredOauthTokens', () =>
    import('#worker/tasks/purge-expired-oauth-tokens.js').then(
      (m) => m.purgeExpiredOauthTokens,
    ),
  ),
  purgeExpiredSessions: lazyTask('purgeExpiredSessions', () =>
    import('#worker/tasks/purge-expired-sessions.js').then(
      (m) => m.purgeExpiredSessions,
    ),
  ),
  purgeExpiredVerifications: lazyTask('purgeExpiredVerifications', () =>
    import('#worker/tasks/purge-expired-verifications.js').then(
      (m) => m.purgeExpiredVerifications,
    ),
  ),
  purgeStaleOauthClients: lazyTask('purgeStaleOauthClients', () =>
    import('#worker/tasks/purge-stale-oauth-clients.js').then(
      (m) => m.purgeStaleOauthClients,
    ),
  ),
  reapAssetUploads: lazyTask('reapAssetUploads', () =>
    import('#worker/tasks/reap-asset-uploads.js').then(
      (m) => m.reapAssetUploads,
    ),
  ),
  reconcileVariantWindows: lazyTask('reconcileVariantWindows', () =>
    import('#worker/tasks/reconcile-variant-windows.js').then(
      (m) => m.reconcileVariantWindows,
    ),
  ),
  reapStuckPublishes: lazyTask('reapStuckPublishes', () =>
    import('#worker/tasks/reap-stuck-publishes.js').then(
      (m) => m.reapStuckPublishes,
    ),
  ),
  reindexSearch: lazyTask('reindexSearch', () =>
    import('#worker/tasks/reindex-search.js').then((m) => m.reindexSearch),
  ),
  sendEmail: lazyTask('sendEmail', () =>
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
    forceReloadRoom: lazyTask('forceReloadRoom', () =>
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
      '15 3 * * * prunePublishHistory ?queue=publish',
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
  await traceAddJob(runner.addJob)(
    'reconcileVariantWindows',
    {},
    {
      jobKey: 'reconcile-variant-windows',
    },
  )

  return runner
}
