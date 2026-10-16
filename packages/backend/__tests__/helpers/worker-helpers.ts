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

export interface PoolHelperOptions {
  addJob?: JobHelpers['addJob']
  attempts?: number
  maxAttempts?: number
}

export function buildPoolHelpers(
  pool: Pool,
  options: PoolHelperOptions = {},
): JobHelpers {
  return {
    logger,
    job: {
      id: 'test-job',
      task_identifier: 'test',
      queue_name: null,
      payload: {},
      priority: 0,
      run_at: new Date(),
      attempts: options.attempts ?? 0,
      max_attempts: options.maxAttempts ?? 1,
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
    addJob: options.addJob ?? (async () => undefined as never),
    addJobs: async (
      specs: {
        identifier: string
        payload: unknown
        jobKey?: string
        maxAttempts?: number
        queueName?: string
      }[],
    ) => {
      for (const spec of specs) {
        // oxlint-disable-next-line no-await-in-loop
        await pool.query(
          `select graphile_worker.add_job(
             $1, payload => $2::json, job_key => $3, max_attempts => $4,
             queue_name => $5, job_key_mode => 'replace'
           )`,
          [
            spec.identifier,
            JSON.stringify(spec.payload),
            spec.jobKey ?? null,
            spec.maxAttempts ?? null,
            spec.queueName ?? null,
          ],
        )
      }
      return []
    },
    abortSignal: new AbortController().signal,
  } as unknown as JobHelpers
}

export const DEAD_JOB_STATES = [
  ['permanently failed', 'attempts = max_attempts'],
  [
    'holds a stale lock',
    `locked_at = now() - interval '5 hours', locked_by = 'killed-worker', attempts = 1`,
  ],
] as const

export async function seedDeadJob(
  client: PoolClient,
  task: string,
  key: string,
  deadState: string,
) {
  await client.query(
    `select graphile_worker.add_job($1, '{}'::json, job_key => $2, max_attempts => 3)`,
    [task, key],
  )
  await client.query(
    `update graphile_worker._private_jobs set ${deadState} where key = $1`,
    [key],
  )
}

export async function jobAttempts(client: PoolClient, key: string) {
  const { rows } = await client.query<{ attempts: number }>(
    `select attempts from graphile_worker.jobs where key = $1`,
    [key],
  )
  return rows[0]?.attempts
}
