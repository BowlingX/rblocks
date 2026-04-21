import { run, type Runner } from 'graphile-worker'

import { publishDocument } from './tasks/publish-document.js'

export async function startWorker(connectionString: string): Promise<Runner> {
  const runner = await run({
    // FIXME: Adjust in prod
    noHandleSignals: true,
    connectionString,
    taskList: {
      publishDocument,
    },
    concurrency: 2,
  })

  return runner
}
