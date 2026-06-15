import type { JobHelpers } from 'graphile-worker'
import type { Pool, PoolClient } from 'pg'

const noop = () => {}
const logger = {
  debug: noop,
  info: noop,
  warn: noop,
  error: noop,
  scope: () => logger,
} as unknown as JobHelpers['logger']

export function buildPoolHelpers(pool: Pool): JobHelpers {
  return {
    logger,
    job: {
      id: 'test-job',
      task_identifier: 'test',
      queue_name: null,
      payload: {},
      priority: 0,
      run_at: new Date(),
      attempts: 0,
      max_attempts: 1,
      last_error: null,
      created_at: new Date(),
      updated_at: new Date(),
      key: null,
      locked_at: null,
      locked_by: null,
      revision: 0,
      flags: null,
    },
    getQueueName: async () => null,
    query: async (text: string, values?: unknown[]) => {
      return pool.query(text, values)
    },
    withPgClient: async <T>(cb: (client: PoolClient) => Promise<T>) => {
      const client = await pool.connect()
      try {
        return await cb(client)
      } finally {
        client.release()
      }
    },
    addJob: async () => undefined as never,
    abortSignal: new AbortController().signal,
  } as unknown as JobHelpers
}
