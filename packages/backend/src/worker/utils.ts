import {
  type AddJobFunction,
  makeWorkerUtils,
  type WorkerUtils,
} from 'graphile-worker'

import { config } from '#config.js'
import { traceAddJob, workerLogger } from '#observability/worker.js'

let runnerAddJob: AddJobFunction | undefined
let utilsPromise: Promise<WorkerUtils> | undefined

export function registerWorkerAddJob(addJob: AddJobFunction | undefined) {
  runnerAddJob = addJob && traceAddJob(addJob)
}

export async function getWorkerAddJob() {
  if (runnerAddJob) return runnerAddJob
  utilsPromise ??= makeWorkerUtils({
    connectionString: config.OWNER_DATABASE_URL,
    logger: workerLogger,
  })
  return traceAddJob((await utilsPromise).addJob)
}

export async function releaseWorkerUtils() {
  if (!utilsPromise) return
  const utils = await utilsPromise
  utilsPromise = undefined
  await utils.release()
}
