import { run, type Runner, WorkerPreset } from 'graphile-worker'

import type { Collaboration } from '../hocuspocus/instance.js'

import { config } from '../config.js'
import { applyPublish } from './tasks/apply-publish.js'
import { classifyAsset } from './tasks/classify-asset.js'
import { createCleanupSymbolReferences } from './tasks/cleanup-symbol-references.js'
import { deleteAssetObjects } from './tasks/delete-asset-objects.js'
import { createForceReloadRoom } from './tasks/force-reload-room.js'
import { processAsset } from './tasks/process-asset.js'
import { pruneAuditLog } from './tasks/prune-audit-log.js'
import { pruneDocumentPublishHistory } from './tasks/prune-document-publish-history.js'
import { purgeDeletedAssets } from './tasks/purge-deleted-assets.js'
import { purgeExpiredClientAssertions } from './tasks/purge-expired-client-assertions.js'
import { purgeExpiredOauthTokens } from './tasks/purge-expired-oauth-tokens.js'
import { purgeExpiredSessions } from './tasks/purge-expired-sessions.js'
import { purgeExpiredVerifications } from './tasks/purge-expired-verifications.js'
import { purgeStaleOauthClients } from './tasks/purge-stale-oauth-clients.js'
import { reapAssetUploads } from './tasks/reap-asset-uploads.js'
import { reapStuckPublishes } from './tasks/reap-stuck-publishes.js'
import { sendEmail } from './tasks/send-email.js'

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
    taskList: {
      applyPublish,
      classifyAsset,
      cleanupSymbolReferences: createCleanupSymbolReferences(hocuspocus),
      deleteAssetObjects,
      forceReloadRoom: createForceReloadRoom(hocuspocus),
      processAsset,
      pruneAuditLog,
      pruneDocumentPublishHistory,
      purgeDeletedAssets,
      purgeExpiredClientAssertions,
      purgeExpiredOauthTokens,
      purgeExpiredSessions,
      purgeExpiredVerifications,
      purgeStaleOauthClients,
      reapAssetUploads,
      reapStuckPublishes,
      sendEmail,
    },
    crontab: [
      '*/5 * * * * reapStuckPublishes',
      '0 3 * * * pruneDocumentPublishHistory',
      '15 3 * * * pruneAuditLog',
      '*/15 * * * * reapAssetUploads',
      '30 3 * * * purgeDeletedAssets',
      '0 4 * * * purgeStaleOauthClients',
      '15 4 * * * purgeExpiredClientAssertions',
      '30 4 * * * purgeExpiredOauthTokens',
      '45 4 * * * purgeExpiredVerifications',
      '0 5 * * * purgeExpiredSessions',
    ].join('\n'),
  })

  return runner
}
