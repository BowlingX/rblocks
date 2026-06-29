import { run, type Runner, WorkerPreset } from 'graphile-worker'

import { applyPublish } from './tasks/apply-publish.js'
import { cleanupSymbolReferences } from './tasks/cleanup-symbol-references.js'
import { forceReloadRoom } from './tasks/force-reload-room.js'
import { pruneDocumentPublishHistory } from './tasks/prune-document-publish-history.js'
import { reapStuckPublishes } from './tasks/reap-stuck-publishes.js'
import { sendEmail } from './tasks/send-email.js'

export async function startWorker(connectionString: string): Promise<Runner> {
  const runner = await run({
    // FIXME: Adjust in prod
    noHandleSignals: true,
    preset: {
      extends: [WorkerPreset],
      worker: {
        connectionString,
        concurrentJobs: 2,
        localQueue: { size: 3 },
        completeJobBatchDelay: 250,
        failJobBatchDelay: 250,
      },
    },
    taskList: {
      applyPublish,
      cleanupSymbolReferences,
      forceReloadRoom,
      pruneDocumentPublishHistory,
      reapStuckPublishes,
      sendEmail,
    },
    crontab: [
      '*/5 * * * * reapStuckPublishes',
      '0 3 * * * pruneDocumentPublishHistory',
    ].join('\n'),
  })

  return runner
}
