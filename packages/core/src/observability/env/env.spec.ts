import { expect, test } from 'vitest'

import { parseObservabilityEnv } from '#observability/env'

test('parses typed logging and tracing settings without supplying SDK exporter defaults', () => {
  expect(parseObservabilityEnv({})).toMatchObject({
    LOG_LEVEL: 'info',
    LOG_FORMAT: 'auto',
    OTEL_SDK_DISABLED: false,
    OTEL_EXPORTER_OTLP_ENDPOINT: undefined,
    OTEL_TRACES_SAMPLER: undefined,
    RBLOCKS_TRACE_INPUTS: undefined,
  })
  expect(
    parseObservabilityEnv({
      OTEL_SERVICE_NAME: 'custom-service',
      OTEL_SDK_DISABLED: 'true',
      OTEL_EXPORTER_OTLP_ENDPOINT: 'http://jaeger:4318',
      OTEL_EXPORTER_OTLP_PROTOCOL: 'http/protobuf',
      OTEL_TRACES_SAMPLER: 'parentbased_traceidratio',
      OTEL_TRACES_SAMPLER_ARG: '0.1',
      RBLOCKS_TRACE_INPUTS: 'false',
      LOG_LEVEL: 'debug',
    }),
  ).toMatchObject({
    OTEL_SERVICE_NAME: 'custom-service',
    OTEL_SDK_DISABLED: true,
    OTEL_EXPORTER_OTLP_ENDPOINT: 'http://jaeger:4318',
    OTEL_EXPORTER_OTLP_PROTOCOL: 'http/protobuf',
    OTEL_TRACES_SAMPLER: 'parentbased_traceidratio',
    OTEL_TRACES_SAMPLER_ARG: '0.1',
    RBLOCKS_TRACE_INPUTS: false,
    LOG_LEVEL: 'debug',
  })
})

test.each([
  ['OTEL_EXPORTER_OTLP_ENDPOINT', 'not-a-url'],
  ['OTEL_EXPORTER_OTLP_PROTOCOL', 'invalid'],
  ['OTEL_SDK_DISABLED', 'maybe'],
  ['LOG_LEVEL', 'verbose'],
])('rejects invalid %s configuration', (name, value) => {
  expect(() => parseObservabilityEnv({ [name]: value })).toThrow(name)
})
