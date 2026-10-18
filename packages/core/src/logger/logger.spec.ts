import { afterEach, expect, test } from 'vitest'

import { createLogger, initializeLogging, withLogContext } from '#logger'
import { parseObservabilityEnv } from '#observability/env'

afterEach(() => initializeLogging())

test('isolates concurrent log fields without an OpenTelemetry SDK', async () => {
  const records: Record<string, unknown>[] = []
  const log = createLogger({
    destination: {
      write: (line) => {
        records.push(JSON.parse(line))
      },
    },
  })
  await Promise.all(
    ['one', 'two'].map((request_id) =>
      withLogContext({ request_id }, async () => {
        await Promise.resolve()
        withLogContext({ task: 'nested' }, () => log.info('nested'))
        log.info('outer')
      }),
    ),
  )
  log.info('outside')
  expect(
    records.map(({ request_id, task, trace_id }) => ({
      request_id,
      task,
      trace_id,
    })),
  ).toEqual([
    { request_id: 'one', task: 'nested', trace_id: undefined },
    { request_id: 'one', task: undefined, trace_id: undefined },
    { request_id: 'two', task: 'nested', trace_id: undefined },
    { request_id: 'two', task: undefined, trace_id: undefined },
    { request_id: undefined, task: undefined, trace_id: undefined },
  ])
})

test('existing child loggers use the configured service without mutating the environment', () => {
  const records: Record<string, unknown>[] = []
  const log = createLogger({
    destination: {
      write: (line) => {
        records.push(JSON.parse(line))
      },
    },
  }).child({ component: 'test' })
  const service = process.env['OTEL_SERVICE_NAME']
  initializeLogging(
    parseObservabilityEnv({ OTEL_SERVICE_NAME: 'configured-service' }),
  )
  log.info('configured')
  expect(records[0]).toMatchObject({
    service: 'configured-service',
    component: 'test',
  })
  expect(process.env['OTEL_SERVICE_NAME']).toBe(service)
})
