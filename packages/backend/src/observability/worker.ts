import {
  context,
  propagation,
  ROOT_CONTEXT,
  SpanKind,
  trace,
  isSpanContextValid,
} from '@opentelemetry/api'
import { logger, withLogContext } from '@rblocks/core/logger'
import { withSpan } from '@rblocks/core/observability'
import { Logger, type AddJobFunction, type Task } from 'graphile-worker'

const TRACE_METADATA = '_rblocksTrace'

function jobFields(job: unknown) {
  if (!job || typeof job !== 'object') return {}
  const fields = [
    ['job_id', 'id'],
    ['task', 'task_identifier'],
    ['attempt', 'attempts'],
  ] as const
  return Object.fromEntries(
    fields.map(([field, key]) => [field, Reflect.get(job, key)]),
  )
}

export const workerLogger = new Logger((scope) => (level, message, meta) => {
  const method = level === 'warning' ? 'warn' : level
  logger[method](
    {
      component: 'worker',
      ...scope,
      ...jobFields(meta?.['job']),
      err: meta?.['error'] ?? meta?.['fatalError'],
      duration_ms: meta?.['duration'],
    },
    message,
  )
})

function carrierOf(payload: unknown): Record<string, string> {
  if (!payload || typeof payload !== 'object') return {}
  const value: unknown = Reflect.get(payload, TRACE_METADATA)
  if (!value || typeof value !== 'object') return {}
  return Object.fromEntries(
    ['traceparent', 'tracestate'].flatMap((key) => {
      const item: unknown = Reflect.get(value, key)
      return typeof item === 'string' && item.length <= 512 ? [[key, item]] : []
    }),
  )
}

export function tracedPayload<T>(payload: T): T {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    return payload
  const carrier: Record<string, string> = {}
  propagation.inject(context.active(), carrier)
  if (!carrier['traceparent']) return payload
  return {
    ...payload,
    [TRACE_METADATA]: {
      traceparent: carrier['traceparent'],
      ...(carrier['tracestate'] && { tracestate: carrier['tracestate'] }),
    },
  }
}

function taskPayload<T>(payload: T): T {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload))
    return payload
  const value = { ...payload }
  Reflect.deleteProperty(value, TRACE_METADATA)
  return value
}

export function traceAddJob(addJob: AddJobFunction): AddJobFunction {
  return (identifier, payload, spec) =>
    withSpan(
      'rblocks.job.enqueue',
      {
        'rblocks.job.task': identifier,
      },
      () => addJob(identifier, tracedPayload(payload), spec),
      { kind: SpanKind.PRODUCER },
    )
}

export function traceTask<T extends keyof GraphileWorker.Tasks>(
  name: T,
  task: Task<T>,
): Task<T> {
  return (payload, helpers) => {
    const source = trace.getSpanContext(
      propagation.extract(ROOT_CONTEXT, carrierOf(payload)),
    )
    const attributes = {
      'rblocks.job.task': name,
      'rblocks.job.id': helpers.job.id,
      'rblocks.job.attempt': helpers.job.attempts,
    }
    return context.with(ROOT_CONTEXT, () =>
      withSpan(
        'rblocks.job.execute',
        attributes,
        () =>
          withLogContext(
            {
              job_id: helpers.job.id,
              task: name,
              attempt: helpers.job.attempts,
            },
            async () => {
              const started = performance.now()
              try {
                const result = await task(taskPayload(payload), {
                  ...helpers,
                  logger: workerLogger.scope({
                    jobId: helpers.job.id,
                    taskIdentifier: name,
                  }),
                  addJob: traceAddJob(helpers.addJob),
                  addJobs: (jobs, ...args) =>
                    helpers.addJobs(
                      jobs.map((job) => ({
                        ...job,
                        payload: tracedPayload(job.payload),
                      })),
                      ...args,
                    ),
                })
                logger.info(
                  { duration_ms: performance.now() - started },
                  'Job completed',
                )
                return result
              } catch (error) {
                logger.error(
                  { err: error, duration_ms: performance.now() - started },
                  'Job failed',
                )
                throw error
              }
            },
          ),
        {
          kind: SpanKind.CONSUMER,
          links:
            source && isSpanContextValid(source) ? [{ context: source }] : [],
        },
      ),
    )
  }
}
