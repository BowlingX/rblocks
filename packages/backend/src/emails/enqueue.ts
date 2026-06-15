import type { SendEmailPayload } from './registry.js'

import { getWorkerAddJob } from '../worker/utils.js'

export async function enqueueSendEmail(payload: SendEmailPayload) {
  const addJob = await getWorkerAddJob()
  await addJob('sendEmail', payload, {
    maxAttempts: 5,
    queueName: 'email',
  })
}
