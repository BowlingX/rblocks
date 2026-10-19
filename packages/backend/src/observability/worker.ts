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
import {
  Logger,
  type AddJobFunction,
  type Job,
  type Task,
} from 'graphile-worker'

const TRACE_METADATA = '_rblocksTrace'

const jobFields = (job: Job) => ({
  job_id: job.id,
  task: job.task_identifier,
  attempt: job.attempts,
})

export const workerLogger = new Logger((scope) => (level, message, meta) => {
  const method = level === 'warning' ? 'warn' : level
  const job = meta?.['job'] as Job | undefined
  logger[method](
    {
      component: 'worker',
      ...scope,
      ...(job && jobFields(job)),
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
  task: Task<T>,
): Task<T> {
  return (payload, helpers) => {
    const source = trace.getSpanContext(
      propagation.extract(ROOT_CONTEXT, carrierOf(payload)),
    )
    const { job } = helpers
    const attributes = {
      'rblocks.job.task': job.task_identifier,
      'rblocks.job.id': job.id,
      'rblocks.job.attempt': job.attempts,
    }
    return context.with(ROOT_CONTEXT, () =>
      withSpan(
        'rblocks.job.execute',
        attributes,
        () =>
          withLogContext(jobFields(job), () =>
            task(taskPayload(payload), {
              ...helpers,
              addJob: traceAddJob(helpers.addJob),
              addJobs: (jobs, ...args) =>
                helpers.addJobs(
                  jobs.map((spec) => ({
                    ...spec,
                    payload: tracedPayload(spec.payload),
                  })),
                  ...args,
                ),
            }),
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
